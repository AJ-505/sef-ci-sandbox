import type { Infer } from 'convex/values'
import { v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import {
  alertStatus,
  escalationLayer,
  riskType,
  STAFF_LAYER_ESCALATION,
  severity,
  staffLayer,
  supportUnit,
} from './constants'

const STAFF_LIMIT = 200

const staffRow = v.object({
  _id: v.id('staff'),
  fullName: v.string(),
  email: v.string(),
  title: v.string(),
  layer: staffLayer,
  office: v.string(),
  active: v.boolean(),
  avatarSeed: v.string(),
})

const issueRow = v.object({
  _id: v.id('alerts'),
  studentId: v.id('students'),
  studentName: v.string(),
  studentNumber: v.string(),
  type: riskType,
  severity,
  status: alertStatus,
  assignedUnit: supportUnit,
  summary: v.string(),
  createdAt: v.number(),
  resolvedAt: v.union(v.number(), v.null()),
  dueAt: v.union(v.number(), v.null()),
  escalationLayer: v.number(),
  assignedStaffId: v.union(v.id('staff'), v.null()),
  assignedStaffName: v.union(v.string(), v.null()),
  escalatedAt: v.union(v.number(), v.null()),
  escalateNote: v.union(v.string(), v.null()),
})

const workloadRow = v.object({
  staffId: v.id('staff'),
  fullName: v.string(),
  layer: staffLayer,
  office: v.string(),
  active: v.boolean(),
  openCount: v.number(),
})

type IssueRow = Infer<typeof issueRow>

function toStaffRow(staff: Doc<'staff'>) {
  return {
    _id: staff._id,
    fullName: staff.fullName,
    email: staff.email,
    title: staff.title,
    layer: staff.layer,
    office: staff.office,
    active: staff.active,
    avatarSeed: staff.avatarSeed,
  }
}

function staffOf(ctx: QueryCtx, layer: Infer<typeof staffLayer> | undefined) {
  const staff = ctx.db.query('staff')
  return layer ? staff.withIndex('by_layer', (q) => q.eq('layer', layer)).take(STAFF_LIMIT) : staff.take(STAFF_LIMIT)
}

async function describeIssues(ctx: QueryCtx, rows: Doc<'alerts'>[]): Promise<IssueRow[]> {
  const students = await Promise.all(rows.map((row) => ctx.db.get(row.studentId)))
  const staff = await Promise.all(rows.map((row) => (row.assignedStaffId ? ctx.db.get(row.assignedStaffId) : null)))

  return rows.map((row, index) => ({
    _id: row._id,
    studentId: row.studentId,
    studentName: students[index]?.fullName ?? 'Unknown',
    studentNumber: students[index]?.studentNumber ?? '',
    type: row.type,
    severity: row.severity,
    status: row.status,
    assignedUnit: row.assignedUnit,
    summary: row.summary,
    createdAt: row.createdAt,
    resolvedAt: row.resolvedAt ?? null,
    dueAt: row.dueAt ?? null,
    escalationLayer: row.escalationLayer ?? 0,
    assignedStaffId: row.assignedStaffId ?? null,
    assignedStaffName: staff[index]?.fullName ?? null,
    escalatedAt: row.escalatedAt ?? null,
    escalateNote: row.escalateNote ?? null,
  }))
}

async function openCountFor(ctx: QueryCtx, staffId: Id<'staff'>): Promise<number> {
  let openCount = 0
  const assigned = ctx.db.query('alerts').withIndex('by_assigned_staff', (q) => q.eq('assignedStaffId', staffId))
  for await (const alert of assigned) {
    if (alert.status !== 'resolved') openCount += 1
  }
  return openCount
}

export const seedStaff = mutation({
  args: {
    staff: v.array(
      v.object({
        fullName: v.string(),
        email: v.string(),
        title: v.string(),
        layer: staffLayer,
        office: v.string(),
        active: v.optional(v.boolean()),
        avatarSeed: v.optional(v.string()),
      }),
    ),
  },
  returns: v.object({ inserted: v.number(), updated: v.number() }),
  handler: async (ctx, { staff }) => {
    let inserted = 0
    let updated = 0

    for (const member of staff) {
      const email = member.email.trim().toLowerCase()
      const existing = await ctx.db
        .query('staff')
        .withIndex('by_email', (q) => q.eq('email', email))
        .unique()
      const fields = {
        fullName: member.fullName,
        email,
        title: member.title,
        layer: member.layer,
        office: member.office,
        active: member.active ?? true,
        avatarSeed: member.avatarSeed ?? member.fullName.split(/\s+/).join('').toLowerCase(),
      }

      if (existing) {
        await ctx.db.patch(existing._id, fields)
        updated += 1
      } else {
        await ctx.db.insert('staff', fields)
        inserted += 1
      }
    }

    return { inserted, updated }
  },
})

export const assignIssue = mutation({
  args: { alertId: v.id('alerts'), staffId: v.id('staff') },
  returns: v.object({ alertId: v.id('alerts'), staffId: v.id('staff'), escalationLayer }),
  handler: async (ctx, { alertId, staffId }) => {
    const alert = await ctx.db.get(alertId)
    if (!alert) throw new Error('Issue not found')
    if (alert.status === 'resolved') throw new Error('This issue is already resolved')

    const staff = await ctx.db.get(staffId)
    if (!staff) throw new Error('Staff member not found')
    if (!staff.active) throw new Error('This staff member is no longer active')

    const layer = STAFF_LAYER_ESCALATION[staff.layer]
    await ctx.db.patch(alertId, { assignedStaffId: staffId, escalationLayer: layer, escalatedAt: undefined })

    return { alertId, staffId, escalationLayer: layer }
  },
})

export const escalateIssue = mutation({
  args: { alertId: v.id('alerts'), note: v.string() },
  returns: v.object({ alertId: v.id('alerts'), escalationLayer, escalatedAt: v.number() }),
  handler: async (ctx, { alertId, note }) => {
    const alert = await ctx.db.get(alertId)
    if (!alert) throw new Error('Issue not found')
    if (alert.status === 'resolved') throw new Error('This issue is already resolved')

    const current = alert.escalationLayer ?? 0
    if (current >= 2) throw new Error('This issue is already with the top administration')

    const next: Infer<typeof escalationLayer> = current === 0 ? 1 : 2
    const escalatedAt = Date.now()
    await ctx.db.patch(alertId, { escalationLayer: next, escalatedAt, escalateNote: note, assignedStaffId: undefined })

    return { alertId, escalationLayer: next, escalatedAt }
  },
})

export const resolveIssue = mutation({
  args: { alertId: v.id('alerts'), outcome: v.string() },
  returns: v.object({ alertId: v.id('alerts'), resolvedAt: v.number() }),
  handler: async (ctx, { alertId, outcome }) => {
    const alert = await ctx.db.get(alertId)
    if (!alert) throw new Error('Issue not found')
    if (alert.status === 'resolved') throw new Error('This issue is already resolved')

    const resolvedAt = Date.now()
    await ctx.db.patch(alertId, { status: 'resolved', resolvedAt })
    await ctx.db.insert('supportActions', {
      studentId: alert.studentId,
      alertId,
      unit: alert.assignedUnit,
      title: 'Issue resolved',
      status: 'completed',
      notes: '',
      outcome,
      openedAt: alert.createdAt,
      closedAt: resolvedAt,
    })

    return { alertId, resolvedAt }
  },
})

export const staffList = query({
  args: { layer: v.optional(staffLayer) },
  returns: v.array(staffRow),
  handler: async (ctx, { layer }) => {
    const staff = await staffOf(ctx, layer)
    return staff
      .map(toStaffRow)
      .sort((a, b) => Number(b.active) - Number(a.active) || a.fullName.localeCompare(b.fullName))
  },
})

export const issueQueue = query({
  args: {
    escalationLayer,
    staffId: v.optional(v.id('staff')),
    status: v.optional(alertStatus),
    limit: v.optional(v.number()),
  },
  returns: v.array(issueRow),
  handler: async (ctx, args) => {
    const status = args.status ?? 'open'
    const limit = Math.min(Math.max(args.limit ?? 50, 1), 200)

    if (args.escalationLayer === 0) {
      const staffId = args.staffId
      if (!staffId) throw new Error('Choose an officer to open their queue')

      const rows = await ctx.db
        .query('alerts')
        .withIndex('by_assigned_staff', (q) => q.eq('assignedStaffId', staffId))
        .filter((q) =>
          q.and(
            q.eq(q.field('escalationLayer'), 0),
            status === 'open' ? q.neq(q.field('status'), 'resolved') : q.eq(q.field('status'), status),
          ),
        )
        .order('desc')
        .take(limit)

      return describeIssues(ctx, rows)
    }

    const rows = await ctx.db
      .query('alerts')
      .withIndex('by_escalation_layer', (q) => q.eq('escalationLayer', args.escalationLayer))
      .filter((q) => (status === 'open' ? q.neq(q.field('status'), 'resolved') : q.eq(q.field('status'), status)))
      .order('desc')
      .take(limit)

    return describeIssues(ctx, rows)
  },
})

export const workloadByStaff = query({
  args: { layer: v.optional(staffLayer) },
  returns: v.array(workloadRow),
  handler: async (ctx, { layer }) => {
    const staff = await staffOf(ctx, layer)
    const rows = await Promise.all(
      staff.map(async (member) => ({
        staffId: member._id,
        fullName: member.fullName,
        layer: member.layer,
        office: member.office,
        active: member.active,
        openCount: await openCountFor(ctx, member._id),
      })),
    )

    return rows.sort((a, b) => b.openCount - a.openCount || a.fullName.localeCompare(b.fullName))
  },
})

export const overdueCount = query({
  args: { now: v.number() },
  returns: v.object({ count: v.number() }),
  handler: async (ctx, { now }) => {
    let count = 0
    const overdue = ctx.db.query('alerts').withIndex('by_due_at', (q) => q.lt('dueAt', now))
    for await (const alert of overdue) {
      if (alert.dueAt === undefined) continue
      if (alert.status === 'resolved') continue
      count += 1
    }
    return { count }
  },
})
