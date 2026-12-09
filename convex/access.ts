import { customAction, customMutation, customQuery } from 'convex-helpers/server/customFunctions'
import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import type { Doc } from './_generated/dataModel'
import { action, internalQuery, mutation, query } from './_generated/server'
import type { QueryCtx } from './_generated/server'
import { STAFF_LAYER_RANK, UNIT_LABELS, staffLayer } from './constants'
import type { StaffLayer, SupportUnit } from './constants'

export type Actor = Doc<'staff'>

type Office = { office?: StaffLayer }

const SESSION_DAYS = 14
const DAY = 86_400_000

export function newToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(24))
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function newExpiry() {
	return Date.now() + SESSION_DAYS * DAY
}

export function personaSignInEnabled(): boolean {
	return (process.env.PERSONA_SIGN_IN ?? 'on') !== 'off'
}

export async function findSession(ctx: QueryCtx, token: string) {
	if (!token) return null
	const session = await ctx.db
		.query('sessions')
		.withIndex('by_token', (q) => q.eq('token', token))
		.unique()
	if (!session || session.expiresAt < Date.now()) return null
	return session
}

export async function actorFromToken(ctx: QueryCtx, token: string): Promise<Actor | null> {
	const session = await findSession(ctx, token)
	if (!session) return null
	const actor = await ctx.db.get(session.staffId)
	return actor?.active ? actor : null
}

async function requireActor(ctx: QueryCtx, token: string, office: StaffLayer = 'officer'): Promise<Actor> {
	const session = await findSession(ctx, token)
	if (!session) throw new ConvexError('Sign in again to continue.')
	const actor = await ctx.db.get(session.staffId)
	if (!actor?.active) throw new ConvexError('That account is no longer active.')
	if (!outranks(actor, office)) throw new ConvexError('Your office cannot do this.')
	return actor
}

export function outranks(actor: Pick<Actor, 'layer'>, layer: StaffLayer) {
	return STAFF_LAYER_RANK[actor.layer] >= STAFF_LAYER_RANK[layer]
}

export function requireUnitOrOffice(actor: Actor, unit: SupportUnit, what: string) {
	if (actor.layer === 'officer' && actor.unit !== unit) {
		throw new ConvexError(`Only ${UNIT_LABELS[unit]} or the director's office can ${what}.`)
	}
}

const session = { args: { token: v.string() } }

export const staffQuery = customQuery(query, {
	...session,
	input: async (ctx, { token }, { office }: Office) => ({
		ctx: { actor: await requireActor(ctx, token, office) },
		args: {},
	}),
})

export const staffMutation = customMutation(mutation, {
	...session,
	input: async (ctx, { token }, { office }: Office) => ({
		ctx: { actor: await requireActor(ctx, token, office) },
		args: {},
	}),
})

export const staffAction = customAction(action, {
	...session,
	input: async (ctx, { token }, { office }: Office) => {
		const actor: Actor = await ctx.runQuery(internal.access.actor, { token, office: office ?? 'officer' })
		return { ctx: { actor }, args: {} }
	},
})

export const actor = internalQuery({
	args: { token: v.string(), office: staffLayer },
	handler: (ctx, { token, office }) => requireActor(ctx, token, office),
})
