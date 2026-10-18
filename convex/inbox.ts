import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { notificationKind } from './constants'
import { requireActor } from './auth'

const LIMIT = 80

const row = v.object({
  _id: v.id('notifications'),
  kind: notificationKind,
  title: v.string(),
  body: v.string(),
  alertId: v.union(v.id('alerts'), v.null()),
  createdAt: v.number(),
  readAt: v.union(v.number(), v.null()),
})

/**
 * The inbox exists so a person who raised a concern learns what happened to
 * it. Closing that loop is the difference between a suggestion box and a
 * record the office trusts.
 */
export const list = query({
  args: { token: v.string() },
  returns: v.array(row),
  handler: async (ctx, { token }) => {
    const actor = await requireActor(ctx, token)
    const items = await ctx.db
      .query('notifications')
      .withIndex('by_staff_and_created', (q) => q.eq('staffId', actor._id))
      .order('desc')
      .take(LIMIT)
    return items.map((item) => ({
      _id: item._id,
      kind: item.kind,
      title: item.title,
      body: item.body,
      alertId: item.alertId ?? null,
      createdAt: item.createdAt,
      readAt: item.readAt ?? null,
    }))
  },
})

export const unreadCount = query({
  args: { token: v.string() },
  returns: v.number(),
  handler: async (ctx, { token }) => {
    const actor = await requireActor(ctx, token)
    const items = await ctx.db
      .query('notifications')
      .withIndex('by_staff_and_created', (q) => q.eq('staffId', actor._id))
      .order('desc')
      .take(LIMIT)
    return items.filter((item) => item.readAt === undefined).length
  },
})

export const markRead = mutation({
  args: { token: v.string(), ids: v.array(v.id('notifications')) },
  returns: v.number(),
  handler: async (ctx, { token, ids }) => {
    const actor = await requireActor(ctx, token)
    let marked = 0
    for (const id of ids) {
      const item = await ctx.db.get(id)
      if (!item || item.staffId !== actor._id || item.readAt !== undefined) continue
      await ctx.db.patch(id, { readAt: Date.now() })
      marked += 1
    }
    return marked
  },
})

export const markAllRead = mutation({
  args: { token: v.string() },
  returns: v.number(),
  handler: async (ctx, { token }) => {
    const actor = await requireActor(ctx, token)
    const items = await ctx.db
      .query('notifications')
      .withIndex('by_staff_and_created', (q) => q.eq('staffId', actor._id))
      .order('desc')
      .take(LIMIT)
    let marked = 0
    for (const item of items) {
      if (item.readAt !== undefined) continue
      await ctx.db.patch(item._id, { readAt: Date.now() })
      marked += 1
    }
    return marked
  },
})
