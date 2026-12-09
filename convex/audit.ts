import { ConvexError, v } from 'convex/values'
import type { Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { staffQuery } from './access'
import { auditAction } from './constants'
import type { AuditAction } from './constants'

export async function audit(
	ctx: MutationCtx,
	entry: {
		actorId?: Id<'staff'>
		action: AuditAction
		subject: string
		subjectId?: string
		studentId?: Id<'students'>
		detail: string
	},
) {
	await ctx.db.insert('auditLog', { at: Date.now(), ...entry })
}

const LIMIT = 60

/**
 * Who read what, and who changed what. Only the Director's office reads it,
 * including the person who wrote the entry.
 */
export const trail = staffQuery({
  args: { action: v.optional(auditAction) },
  returns: v.array(
    v.object({
      _id: v.id('auditLog'),
      at: v.number(),
      actorName: v.union(v.string(), v.null()),
      action: auditAction,
      subject: v.string(),
      detail: v.string(),
    }),
  ),
  handler: async (ctx, { action }) => {
    const { actor } = ctx
    if (actor.layer !== 'director') {
      throw new ConvexError("Only the director's office reads the audit trail.")
    }
    const entries = action
      ? await ctx.db
          .query('auditLog')
          .withIndex('by_action_at', (q) => q.eq('action', action))
          .order('desc')
          .take(LIMIT)
      : await ctx.db.query('auditLog').withIndex('by_at').order('desc').take(LIMIT)

    const names = new Map<string, string>()
    const rows = [] as Array<{
      _id: (typeof entries)[number]['_id']
      at: number
      actorName: string | null
      action: AuditAction
      subject: string
      detail: string
    }>
    for (const entry of entries) {
      let name: string | null = null
      if (entry.actorId) {
        if (!names.has(entry.actorId)) {
          const person = await ctx.db.get(entry.actorId)
          names.set(entry.actorId, person?.fullName ?? 'Unknown')
        }
        name = names.get(entry.actorId) ?? null
      }
      rows.push({
        _id: entry._id,
        at: entry.at,
        actorName: name,
        action: entry.action,
        subject: entry.subject,
        detail: entry.detail,
      })
    }
    return rows
  },
})
