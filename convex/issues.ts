import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { mutation, query } from './_generated/server'
import {
  alertStatus,
  DUE_DAYS,
  ESCALATES_TO,
  issueEventKind,
  OPEN_ALERT_STATUSES,
  riskType,
  severity,
  staffLayer,
  studentStatus,
  supportUnit,
  touchpointKey,
  UNIT_FOR_RISK,
} from './constants'
import type { Severity, StaffLayer } from './constants'
import { notify, requireActor } from './auth'
import { deactivateIndicators } from './indicators'
import { issueStepRefusal } from './states'
import type { IssueStep } from './states'

const DAY = 86_400_000
const DESK_LIMIT = 300
const RESOLVED_LIMIT = 40
const STAFF_LIMIT = 200
const LAYER_RANK: Record<StaffLayer, number> = { officer: 0, director: 1, vc: 2 }
const SEVERITY_RANK: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 }

const issueRow = v.object({
  _id: v.id('alerts'),
  studentId: v.id('students'),
  studentName: v.string(),
  studentNumber: v.string(),
  type: riskType,
  severity,
  status: alertStatus,
  unit: supportUnit,
  summary: v.string(),
  createdAt: v.number(),
  dueAt: v.number(),
  resolvedAt: v.union(v.number(), v.null()),
  layer: staffLayer,
  staffId: v.union(v.id('staff'), v.null()),
  staffName: v.union(v.string(), v.null()),
})

const staffRow = v.object({
  _id: v.id('staff'),
  fullName: v.string(),
  title: v.string(),
  layer: staffLayer,
  unit: v.union(supportUnit, v.null()),
  openCount: v.number(),
})

const eventRow = v.object({
  _id: v.id('issueEvents'),
  kind: issueEventKind,
  actorName: v.union(v.string(), v.null()),
  staffName: v.union(v.string(), v.null()),
  layer: v.union(staffLayer, v.null()),
  note: v.string(),
  at: v.number(),
})

type IssueRow = Infer<typeof issueRow>

async function describe(ctx: QueryCtx, alerts: Doc<'alerts'>[]): Promise<IssueRow[]> {
  const students = await Promise.all(alerts.map((alert) => ctx.db.get(alert.studentId)))
  const staff = await Promise.all(alerts.map((alert) => (alert.assignedStaffId ? ctx.db.get(alert.assignedStaffId) : null)))
  return alerts.map((alert, index) => ({
    _id: alert._id,
    studentId: alert.studentId,
    studentName: students[index]?.fullName ?? 'Unknown student',
    studentNumber: students[index]?.studentNumber ?? '',
    type: alert.type,
    severity: alert.severity,
    status: alert.status,
    unit: alert.assignedUnit,
    summary: alert.summary,
    createdAt: alert.createdAt,
    dueAt: alert.dueAt,
    resolvedAt: alert.resolvedAt ?? null,
    layer: alert.layer,
    staffId: alert.assignedStaffId ?? null,
    staffName: staff[index]?.fullName ?? null,
  }))
}

function byUrgency(a: IssueRow, b: IssueRow) {
  return SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.dueAt - b.dueAt
}

async function openAtLayer(ctx: QueryCtx, layer: StaffLayer) {
  const batches = await Promise.all(
    OPEN_ALERT_STATUSES.map((status) =>
      ctx.db
        .query('alerts')
        .withIndex('by_layer_and_status', (q) => q.eq('layer', layer).eq('status', status))
        .take(DESK_LIMIT),
    ),
  )
  return batches.flat()
}

async function openForStaff(ctx: QueryCtx, staffId: Id<'staff'>) {
  const batches = await Promise.all(
    OPEN_ALERT_STATUSES.map((status) =>
      ctx.db
        .query('alerts')
        .withIndex('by_staff_and_status', (q) => q.eq('assignedStaffId', staffId).eq('status', status))
        .take(DESK_LIMIT),
    ),
  )
  return batches.flat()
}

export async function allOpen(ctx: QueryCtx) {
  const layers: StaffLayer[] = ['vc', 'director', 'officer']
  return (await Promise.all(layers.map((layer) => openAtLayer(ctx, layer)))).flat()
}

export const open = query({
  args: { layer: v.optional(staffLayer), staffId: v.optional(v.id('staff')) },
  returns: v.array(issueRow),
  handler: async (ctx, { layer, staffId }) => {
    if (staffId) return (await describe(ctx, await openForStaff(ctx, staffId))).sort(byUrgency)
    const alerts = layer ? await openAtLayer(ctx, layer) : await allOpen(ctx)
    return (await describe(ctx, alerts)).sort(byUrgency)
  },
})

export const recentlyResolved = query({
  args: {},
  returns: v.array(issueRow),
  handler: async (ctx) => {
    const alerts = await ctx.db
      .query('alerts')
      .withIndex('by_status_and_resolved_at', (q) => q.eq('status', 'resolved'))
      .order('desc')
      .take(RESOLVED_LIMIT)
    return describe(ctx, alerts)
  },
})

export const detail = query({
  args: { alertId: v.id('alerts') },
  returns: v.union(
    v.null(),
    v.object({
      issue: issueRow,
      student: v.object({
        school: v.string(),
        programme: v.string(),
        yearOfStudy: v.number(),
        status: studentStatus,
      }),
      history: v.array(eventRow),
      trail: v.array(
        v.object({
          _id: v.id('signals'),
          title: v.string(),
          detail: v.string(),
          source: touchpointKey,
          severity,
          occurredAt: v.number(),
        }),
      ),
    }),
  ),
  handler: async (ctx, { alertId }) => {
    const alert = await ctx.db.get(alertId)
    if (!alert) return null
    const student = await ctx.db.get(alert.studentId)
    if (!student) return null
    const [issue] = await describe(ctx, [alert])

    const events = await ctx.db
      .query('issueEvents')
      .withIndex('by_alert_and_at', (q) => q.eq('alertId', alertId))
      .order('desc')
      .take(50)
    const people = new Map<Id<'staff'>, string>()
    for (const id of events.flatMap((event) => [event.actorId, event.staffId])) {
      if (!id || people.has(id)) continue
      const member = await ctx.db.get(id)
      people.set(id, member?.fullName ?? 'Former staff member')
    }

    const signals = await ctx.db
      .query('signals')
      .withIndex('by_student_occurred', (q) => q.eq('studentId', alert.studentId))
      .order('desc')
      .take(8)

    return {
      issue,
      student: {
        school: student.school,
        programme: student.programme,
        yearOfStudy: student.yearOfStudy,
        status: student.status,
      },
      history: events.map((event) => ({
        _id: event._id,
        kind: event.kind,
        actorName: event.actorId ? (people.get(event.actorId) ?? null) : null,
        staffName: event.staffId ? (people.get(event.staffId) ?? null) : null,
        layer: event.layer ?? null,
        note: event.note,
        at: event.at,
      })),
      trail: signals.map((signal) => ({
        _id: signal._id,
        title: signal.title,
        detail: signal.detail,
        source: signal.source,
        severity: signal.severity,
        occurredAt: signal.occurredAt,
      })),
    }
  },
})

export const staff = query({
  args: {},
  returns: v.array(staffRow),
  handler: async (ctx) => {
    const members = await ctx.db.query('staff').take(STAFF_LIMIT)
    const active = members.filter((member) => member.active)
    const rows = await Promise.all(
      active.map(async (member) => ({
        _id: member._id,
        fullName: member.fullName,
        title: member.title,
        layer: member.layer,
        unit: member.unit ?? null,
        openCount: (await openForStaff(ctx, member._id)).length,
      })),
    )
    return rows.sort((a, b) => LAYER_RANK[b.layer] - LAYER_RANK[a.layer])
  },
})

async function load(ctx: MutationCtx, alertId: Id<'alerts'>, token: string) {
  const alert = await ctx.db.get(alertId)
  if (!alert) throw new ConvexError('This issue no longer exists.')
  if (alert.status === 'resolved') throw new ConvexError('This issue is already solved.')
  const actor = await requireActor(ctx, token)
  return { alert, actor }
}

/**
 * The one place that decides whether a step is allowed. The screen builds its
 * buttons from the same table, so a button that is offered is a step the
 * server will accept.
 */
function requireStep(step: IssueStep, actor: Doc<'staff'>, alert: Doc<'alerts'>) {
  const refusal = issueStepRefusal(step, actor, {
    status: alert.status,
    layer: alert.layer,
    assignedStaffId: alert.assignedStaffId ?? null,
  })
  if (refusal) throw new ConvexError(refusal)
}

/**
 * A student is at risk while an issue about them is still open. When the
 * last one is solved, they are not at risk any more.
 */
async function clearAtRisk(ctx: MutationCtx, studentId: Id<'students'>) {
  const student = await ctx.db.get(studentId)
  if (!student || student.status !== 'at_risk') return
  const alerts = await ctx.db
    .query('alerts')
    .withIndex('by_student', (q) => q.eq('studentId', studentId))
    .take(DESK_LIMIT)
  if (alerts.some((alert) => alert.status !== 'resolved')) return
  await ctx.db.patch(studentId, { status: 'active' })
}

function requireNote(note: string, message: string) {
  const trimmed = note.trim()
  if (!trimmed) throw new ConvexError(message)
  return trimmed
}

async function record(
  ctx: MutationCtx,
  event: { alertId: Id<'alerts'>; kind: Infer<typeof issueEventKind>; actorId: Id<'staff'>; note: string; staffId?: Id<'staff'>; layer?: StaffLayer },
) {
  await ctx.db.insert('issueEvents', { ...event, at: Date.now() })
}

function freshDue(alert: Doc<'alerts'>) {
  return Date.now() + DUE_DAYS[alert.severity] * DAY
}

const RAISES_ISSUE: Severity[] = ['high', 'critical']

export async function raiseIssue(
  ctx: MutationCtx,
  found: {
    studentId: Id<'students'>
    indicatorId: Id<'riskIndicators'>
    type: Infer<typeof riskType>
    severity: Severity
    summary: string
    at: number
    raisedByStaffId?: Id<'staff'>
    raisedByNote?: string
    source?: string
  },
): Promise<{ alertId: Id<'alerts'> | null; opened: boolean }> {
  if (!RAISES_ISSUE.includes(found.severity)) return { alertId: null, opened: false }
  const existing = await ctx.db
    .query('alerts')
    .withIndex('by_student', (q) => q.eq('studentId', found.studentId))
    .take(DESK_LIMIT)
  const open = existing.find((alert) => alert.type === found.type && alert.status !== 'resolved')
  if (open) {
    if (SEVERITY_RANK[found.severity] < SEVERITY_RANK[open.severity]) await ctx.db.patch(open._id, { severity: found.severity })
    return { alertId: open._id, opened: false }
  }
  const alertId = await ctx.db.insert('alerts', {
    studentId: found.studentId,
    indicatorId: found.indicatorId,
    type: found.type,
    severity: found.severity,
    status: 'open',
    assignedUnit: UNIT_FOR_RISK[found.type],
    summary: found.summary,
    createdAt: found.at,
    layer: 'director',
    dueAt: Date.now() + DUE_DAYS[found.severity] * DAY,
    raisedByStaffId: found.raisedByStaffId,
    raisedByNote: found.raisedByNote,
    source: found.source,
  })
  const student = await ctx.db.get(found.studentId)
  if (student?.status === 'active') await ctx.db.patch(found.studentId, { status: 'at_risk' })
  return { alertId, opened: true }
}

const actionArgs = { alertId: v.id('alerts'), token: v.string() }

export const assign = mutation({
  args: { ...actionArgs, staffId: v.id('staff'), note: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { alertId, token, staffId, note }) => {
    const { alert, actor } = await load(ctx, alertId, token)
    requireStep('assign', actor, alert)
    const target = await ctx.db.get(staffId)
    if (!target?.active) throw new ConvexError('That person is not available.')
    if (LAYER_RANK[target.layer] > LAYER_RANK[actor.layer]) throw new ConvexError('You can only hand work to your own office or the offices below it.')

    const handover = Boolean(alert.assignedStaffId)
    await ctx.db.patch(alertId, {
      layer: target.layer,
      assignedStaffId: staffId,
      status: alert.status === 'in_progress' ? 'in_progress' : 'assigned',
      dueAt: freshDue(alert),
    })
    await record(ctx, {
      alertId,
      kind: handover ? 'reassigned' : 'assigned',
      actorId: actor._id,
      staffId,
      layer: target.layer,
      note: note?.trim() ?? '',
    })
    if (alert.raisedByStaffId && alert.raisedByStaffId !== staffId) {
      const student = await ctx.db.get(alert.studentId)
      await notify(ctx, alert.raisedByStaffId, {
        kind: 'concern_picked_up',
        alertId,
        title: `Your concern about ${student?.fullName ?? 'a student'} was handed to ${target.fullName}`,
        body: note?.trim() ?? '',
      })
    }
    return null
  },
})

export const start = mutation({
  args: actionArgs,
  returns: v.null(),
  handler: async (ctx, { alertId, token }) => {
    const { alert, actor } = await load(ctx, alertId, token)
    requireStep('start', actor, alert)
    await ctx.db.patch(alertId, { status: 'in_progress', assignedStaffId: alert.assignedStaffId ?? actor._id })
    await record(ctx, { alertId, kind: 'started', actorId: actor._id, note: '' })
    return null
  },
})

export const escalate = mutation({
  args: { ...actionArgs, note: v.string() },
  returns: v.null(),
  handler: async (ctx, { alertId, token, note }) => {
    const { alert, actor } = await load(ctx, alertId, token)
    requireStep('escalate', actor, alert)
    const reason = requireNote(note, 'Say why this needs to go up.')
    const next = ESCALATES_TO[alert.layer]
    if (!next) throw new ConvexError("This issue is already with the Vice-Chancellor's office.")

    await ctx.db.patch(alertId, { layer: next, assignedStaffId: undefined, status: 'open', dueAt: freshDue(alert) })
    await record(ctx, { alertId, kind: 'escalated', actorId: actor._id, layer: next, note: reason })
    if (alert.raisedByStaffId) {
      const student = await ctx.db.get(alert.studentId)
      await notify(ctx, alert.raisedByStaffId, {
        kind: 'concern_returned',
        alertId,
        title: `Your concern about ${student?.fullName ?? 'a student'} has gone up`,
       	body: reason,
      })
    }
    return null
  },
})

export const returnWithDecision = mutation({
  args: { ...actionArgs, note: v.string() },
  returns: v.null(),
  handler: async (ctx, { alertId, token, note }) => {
    const { alert, actor } = await load(ctx, alertId, token)
    requireStep('decide', actor, alert)
    const decision = requireNote(note, 'Write the decision before you send it back.')

    await ctx.db.patch(alertId, { layer: 'director', assignedStaffId: undefined, status: 'open', dueAt: freshDue(alert) })
    await record(ctx, { alertId, kind: 'returned', actorId: actor._id, layer: 'director', note: decision })
    const student = await ctx.db.get(alert.studentId)
    const listeners = new Set<Id<'staff'>>()
    if (alert.raisedByStaffId) listeners.add(alert.raisedByStaffId)
    for (const listener of listeners) {
      await notify(ctx, listener, {
        kind: 'concern_decided',
        alertId,
        title: `A decision came back on ${student?.fullName ?? 'a student'}`,
        body: decision,
      })
    }
    return null
  },
})

export const resolve = mutation({
  args: { ...actionArgs, outcome: v.string() },
  returns: v.null(),
  handler: async (ctx, { alertId, token, outcome }) => {
    const { alert, actor } = await load(ctx, alertId, token)
    requireStep('resolve', actor, alert)
    const result = requireNote(outcome, 'Say what was done to solve it.')
    const resolvedAt = Date.now()

    await ctx.db.patch(alertId, { status: 'resolved', resolvedAt })
    await ctx.db.insert('supportActions', {
      studentId: alert.studentId,
      alertId,
      unit: alert.assignedUnit,
      title: 'Issue solved',
      status: 'completed',
      notes: '',
      outcome: result,
      openedAt: alert.createdAt,
      closedAt: resolvedAt,
    })
    await record(ctx, { alertId, kind: 'resolved', actorId: actor._id, note: result })
    await deactivateIndicators(ctx, alert.studentId, alert.type)
    await clearAtRisk(ctx, alert.studentId)
    if (alert.raisedByStaffId && alert.raisedByStaffId !== actor._id) {
      const student = await ctx.db.get(alert.studentId)
      await notify(ctx, alert.raisedByStaffId, {
        kind: 'concern_resolved',
       	alertId,
        title: `Your concern about ${student?.fullName ?? 'a student'} is closed`,
       	body: result,
      })
    }
    return null
  },
})

export const addNote = mutation({
  args: { ...actionArgs, note: v.string() },
  returns: v.null(),
  handler: async (ctx, { alertId, token, note }) => {
    const { alert, actor } = await load(ctx, alertId, token)
    requireStep('note', actor, alert)
    await record(ctx, { alertId, kind: 'note', actorId: actor._id, note: requireNote(note, 'Write a note first.') })
    return null
  },
})
