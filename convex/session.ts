import { v } from 'convex/values'
import { internalMutation, mutation, query } from './_generated/server'
import { STAFF_LAYER_RANK, staffLayer, supportUnit } from './constants'
import type { StaffLayer } from './constants'
import { audit, newExpiry, newToken, personaSignInEnabled } from './auth'

const ROSTER_LIMIT = 100

export const personaSignIn = query({
	args: {},
	returns: v.object({ enabled: v.boolean() }),
	handler: async () => ({ enabled: personaSignInEnabled() }),
})

export const roster = query({
	args: {},
	returns: v.array(
		v.object({
			_id: v.id('staff'),
			fullName: v.string(),
			title: v.string(),
			layer: staffLayer,
			unit: v.union(supportUnit, v.null()),
		}),
	),
	handler: async (ctx) => {
		const members = await ctx.db.query('staff').take(ROSTER_LIMIT)
		return members
			.filter((member) => member.active)
			.map((member) => ({
				_id: member._id,
				fullName: member.fullName,
				title: member.title,
				layer: member.layer,
				unit: member.unit ?? null,
			}))
			.sort((a, b) => STAFF_LAYER_RANK[b.layer] - STAFF_LAYER_RANK[a.layer] || a.fullName.localeCompare(b.fullName))
	},
})

export const signIn = mutation({
	args: { staffId: v.id('staff') },
	returns: v.union(v.string(), v.null()),
	handler: async (ctx, { staffId }) => {
		if (!personaSignInEnabled()) return null
		const staff = await ctx.db.get(staffId)
		if (!staff?.active) throw new Error('That person is not available.')

		const now = Date.now()
		for (const stale of await ctx.db
			.query('sessions')
			.withIndex('by_staff', (q) => q.eq('staffId', staffId))
			.collect()) {
			if (stale.expiresAt < now) await ctx.db.delete(stale._id)
		}

		const token = newToken()
		await ctx.db.insert('sessions', {
			token,
			staffId,
			via: 'persona',
			createdAt: now,
			lastSeenAt: now,
			expiresAt: newExpiry(),
		})
		await audit(ctx, {
			actorId: staffId,
			action: 'sign_in',
			subject: 'session',
			subjectId: staffId,
			detail: `${staff.fullName} signed in to the pilot.`,
		})
		return token
	},
})

/**
 * Used only by internal seed code, which has no signed in person behind it.
 * It is not reachable from a client, and it refuses anyone below the
 * director's office.
 */
export const mintForSeed = internalMutation({
  args: { email: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { email }) => {
    const staff = await ctx.db
      .query('staff')
      .withIndex('by_email', (q) => q.eq('email', email))
      .first()
    if (!staff?.active) return null
    if (STAFF_LAYER_RANK[staff.layer] < STAFF_LAYER_RANK.director) return null
    const now = Date.now()
    const token = newToken()
    await ctx.db.insert('sessions', {
      token,
      staffId: staff._id,
      via: 'seed',
      createdAt: now,
      lastSeenAt: now,
      expiresAt: newExpiry(),
    })
    return token
  },
})

export const signOut = mutation({
	args: { token: v.string() },
	returns: v.null(),
	handler: async (ctx, { token }) => {
		const session = await ctx.db
			.query('sessions')
			.withIndex('by_token', (q) => q.eq('token', token))
			.unique()
		if (session) await ctx.db.delete(session._id)
		return null
	},
})

const actorShape = v.object({
	_id: v.id('staff'),
	fullName: v.string(),
	title: v.string(),
	layer: staffLayer,
	unit: v.union(supportUnit, v.null()),
	email: v.string(),
})

export const whoami = query({
	args: { token: v.string() },
	returns: v.union(actorShape, v.null()),
	handler: async (ctx, { token }) => {
		if (!token) return null
		const session = await ctx.db
			.query('sessions')
			.withIndex('by_token', (q) => q.eq('token', token))
			.unique()
		if (!session || session.expiresAt < Date.now()) return null
		const staff = await ctx.db.get(session.staffId)
		if (!staff?.active) return null
		return {
			_id: staff._id,
			fullName: staff.fullName,
			title: staff.title,
			layer: staff.layer,
			unit: staff.unit ?? null,
			email: staff.email,
		}
	},
})

export const layers = query({
	args: {},
	returns: v.object({ vc: v.number(), director: v.number(), officer: v.number() }),
	handler: async (ctx) => {
		const members = (await ctx.db.query('staff').take(ROSTER_LIMIT)).filter((member) => member.active)
		const count = (layer: StaffLayer) => members.filter((member) => member.layer === layer).length
		return { vc: count('vc'), director: count('director'), officer: count('officer') }
	},
})
