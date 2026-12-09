import { v } from 'convex/values'
import type { Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { staffMutation, staffQuery } from './access'
import { notificationKind } from './constants'
import type { NotificationKind, StaffLayer } from './constants'

type Message = { kind: NotificationKind; title: string; body: string; alertId?: Id<'alerts'> }

export async function notify(ctx: MutationCtx, staffId: Id<'staff'>, message: Message) {
	await ctx.db.insert('notifications', { staffId, createdAt: Date.now(), ...message })
}

export async function notifyOffice(ctx: MutationCtx, layer: StaffLayer, message: Message) {
	const office = await ctx.db
		.query('staff')
		.withIndex('by_layer', (q) => q.eq('layer', layer))
		.take(50)
	for (const member of office) {
		if (member.active) await notify(ctx, member._id, message)
	}
}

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
export const list = staffQuery({
  args: {},
  returns: v.array(row),
  handler: async (ctx) => {
    const { actor } = ctx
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

export const unreadCount = staffQuery({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const { actor } = ctx
    const items = await ctx.db
      .query('notifications')
      .withIndex('by_staff_and_created', (q) => q.eq('staffId', actor._id))
      .order('desc')
      .take(LIMIT)
    return items.filter((item) => item.readAt === undefined).length
  },
})

export const markRead = staffMutation({
  args: { ids: v.array(v.id('notifications')) },
  returns: v.number(),
  handler: async (ctx, { ids }) => {
    const { actor } = ctx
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

export const markAllRead = staffMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const { actor } = ctx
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
