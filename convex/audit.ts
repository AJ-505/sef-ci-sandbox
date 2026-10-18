import { v } from 'convex/values'
import { query } from './_generated/server'
import { requireActor } from './auth'

const LIMIT = 60

/**
 * Who read what, and who changed what. Only the Director's office reads it,
 * including the person who wrote the entry.
 */
export const trail = query({
  args: { token: v.string(), action: v.optional(v.string()) },
  returns: v.array(
    v.object({
      _id: v.id('auditLog'),
      at: v.number(),
      actorName: v.union(v.string(), v.null()),
      action: v.string(),
      subject: v.string(),
      detail: v.string(),
    }),
  ),
  handler: async (ctx, { token, action }) => {
    const actor = await requireActor(ctx, token)
    if (actor.layer !== 'director') {
      throw new Error("Only the director's office reads the audit trail.")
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
      action: string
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
