import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import {
  alertStatus,
  DUE_DAYS,
  ESCALATES_TO,
  issueEventKind,
  OPEN_ALERT_STATUSES,
  riskType,
  severity,
  STAFF_LAYER_RANK,
  staffLayer,
  studentStatus,
  supportUnit,
  touchpointKey,
  UNIT_FOR_RISK,
} from './constants'
import type { NotificationKind, Severity, StaffLayer } from './constants'
import { notify } from './inbox'
import { readableSignals } from './privacy'
import { staffMutation, staffQuery } from './access'
import type { Actor } from './access'
import { deactivateIndicators } from './indicators'
import type { Finding } from './findings'
import { isSerious, mostSevereFirst, worseSeverity } from './severity'
import { issueStepRefusal, mayAssignTo, onMyDesk } from './states'
import type { IssueStep } from './states'

const DAY = 86_400_000
const DESK_LIMIT = 300
const RESOLVED_LIMIT = 40
const STAFF_LIMIT = 200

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
  return mostSevereFirst(a.severity, b.severity) || a.dueAt - b.dueAt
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
  const batches = await Promise.all(
    OPEN_ALERT_STATUSES.map((status) =>
      ctx.db
        .query('alerts')
        .withIndex('by_status_and_resolved_at', (q) => q.eq('status', status))
        .collect(),
    ),
  )
  return batches.flat()
}

export const open = staffQuery({
  args: { layer: v.optional(staffLayer), staffId: v.optional(v.id('staff')) },
  returns: v.array(issueRow),
  handler: async (ctx, { layer, staffId }) => {
    if (staffId) return (await describe(ctx, await openForStaff(ctx, staffId))).sort(byUrgency)
    const alerts = layer ? await openAtLayer(ctx, layer) : await allOpen(ctx)
    return (await describe(ctx, alerts)).sort(byUrgency)
  },
})

export const recentlyResolved = staffQuery({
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

export const detail = staffQuery({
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
          redacted: v.boolean(),
          revealable: v.boolean(),
          logId: v.optional(v.id('logs')),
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
      trail: (await readableSignals(ctx, ctx.actor, signals)).map((signal) => ({
        _id: signal._id,
        title: signal.title,
        detail: signal.detail,
        redacted: signal.redacted,
        revealable: signal.revealable,
        logId: signal.logId,
        source: signal.source,
        severity: signal.severity,
        occurredAt: signal.occurredAt,
      })),
    }
  },
})

export const staff = staffQuery({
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
    return rows.sort((a, b) => STAFF_LAYER_RANK[b.layer] - STAFF_LAYER_RANK[a.layer])
  },
})

async function take(ctx: MutationCtx & { actor: Actor }, alertId: Id<'alerts'>, step: IssueStep) {
  const alert = await ctx.db.get(alertId)
  if (!alert) throw new ConvexError('This issue no longer exists.')
  const refusal = issueStepRefusal(step, ctx.actor, {
    status: alert.status,
    layer: alert.layer,
    assignedStaffId: alert.assignedStaffId ?? null,
  })
  if (refusal) throw new ConvexError(refusal)
  return { alert, actor: ctx.actor }
}

async function tellRaiser(
  ctx: MutationCtx,
  alert: Doc<'alerts'>,
  actorId: Id<'staff'>,
  message: { kind: NotificationKind; title: (student: string) => string; body: string },
  handedTo?: Id<'staff'>,
) {
  const raiser = alert.raisedByStaffId
  if (!raiser || raiser === actorId || raiser === handedTo) return
  const student = await ctx.db.get(alert.studentId)
  await notify(ctx, raiser, {
    kind: message.kind,
    alertId: alert._id,
    title: message.title(student?.fullName ?? 'a student'),
    body: message.body,
  })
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

function freshDue(severity: Severity) {
  return Date.now() + DUE_DAYS[severity] * DAY
}

export async function raiseIssue(
  ctx: MutationCtx,
  found: Finding & { indicatorId: Id<'riskIndicators'> },
): Promise<{ alertId: Id<'alerts'> | null; opened: boolean }> {
  if (!isSerious(found.severity)) return { alertId: null, opened: false }
  const existing = await ctx.db
    .query('alerts')
    .withIndex('by_student', (q) => q.eq('studentId', found.studentId))
    .take(DESK_LIMIT)
  const open = existing.find((alert) => alert.type === found.type && alert.status !== 'resolved')
  if (open) {
    const severity = worseSeverity(open.severity, found.severity)
    if (severity !== open.severity) await ctx.db.patch(open._id, { severity })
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
    dueAt: freshDue(found.severity),
    raisedByStaffId: found.raisedByStaffId,
    raisedByNote: found.raisedByNote,
    source: found.source,
  })
  const student = await ctx.db.get(found.studentId)
  if (student?.status === 'active') await ctx.db.patch(found.studentId, { status: 'at_risk' })
  return { alertId, opened: true }
}

const actionArgs = { alertId: v.id('alerts') }

export const assign = staffMutation({
  args: { ...actionArgs, staffId: v.id('staff'), note: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { alertId, staffId, note }) => {
    const { alert, actor } = await take(ctx, alertId, 'assign')
    const target = await ctx.db.get(staffId)
    if (!target?.active) throw new ConvexError('That person is not available.')
    if (!mayAssignTo(actor, target)) throw new ConvexError('You can only hand work to your own office or the offices below it.')
    const said = note?.trim() ?? ''

    await ctx.db.patch(alertId, {
      layer: target.layer,
      assignedStaffId: staffId,
      status: alert.status === 'in_progress' ? 'in_progress' : 'assigned',
      dueAt: freshDue(alert.severity),
    })
    await record(ctx, {
      alertId,
      kind: alert.assignedStaffId ? 'reassigned' : 'assigned',
      actorId: actor._id,
      staffId,
      layer: target.layer,
      note: said,
    })
    await tellRaiser(
      ctx,
      alert,
      actor._id,
      {
        kind: 'concern_picked_up',
        title: (student) => `Your concern about ${student} was handed to ${target.fullName}`,
        body: said,
      },
      staffId,
    )
    return null
  },
})

export const start = staffMutation({
  args: actionArgs,
  returns: v.null(),
  handler: async (ctx, { alertId }) => {
    const { alert, actor } = await take(ctx, alertId, 'start')
    await ctx.db.patch(alertId, { status: 'in_progress', assignedStaffId: alert.assignedStaffId ?? actor._id })
    await record(ctx, { alertId, kind: 'started', actorId: actor._id, note: '' })
    return null
  },
})

export const escalate = staffMutation({
  args: { ...actionArgs, note: v.string() },
  returns: v.null(),
  handler: async (ctx, { alertId, note }) => {
    const { alert, actor } = await take(ctx, alertId, 'escalate')
    const reason = requireNote(note, 'Say why this needs to go up.')
    const next = ESCALATES_TO[alert.layer] ?? 'vc'

    await ctx.db.patch(alertId, { layer: next, assignedStaffId: undefined, status: 'open', dueAt: freshDue(alert.severity) })
    await record(ctx, { alertId, kind: 'escalated', actorId: actor._id, layer: next, note: reason })
    await tellRaiser(ctx, alert, actor._id, {
      kind: 'concern_returned',
      title: (student) => `Your concern about ${student} has gone up`,
      body: reason,
    })
    return null
  },
})

export const returnWithDecision = staffMutation({
  args: { ...actionArgs, note: v.string() },
  returns: v.null(),
  handler: async (ctx, { alertId, note }) => {
    const { alert, actor } = await take(ctx, alertId, 'decide')
    const decision = requireNote(note, 'Write the decision before you send it back.')

    await ctx.db.patch(alertId, { layer: 'director', assignedStaffId: undefined, status: 'open', dueAt: freshDue(alert.severity) })
    await record(ctx, { alertId, kind: 'returned', actorId: actor._id, layer: 'director', note: decision })
    await tellRaiser(ctx, alert, actor._id, {
      kind: 'concern_decided',
      title: (student) => `A decision came back on ${student}`,
      body: decision,
    })
    return null
  },
})

export const resolve = staffMutation({
  args: { ...actionArgs, outcome: v.string() },
  returns: v.null(),
  handler: async (ctx, { alertId, outcome }) => {
    const { alert, actor } = await take(ctx, alertId, 'resolve')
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
    await tellRaiser(ctx, alert, actor._id, {
      kind: 'concern_resolved',
      title: (student) => `Your concern about ${student} is closed`,
      body: result,
    })
    return null
  },
})

export const addNote = staffMutation({
  args: { ...actionArgs, note: v.string() },
  returns: v.null(),
  handler: async (ctx, { alertId, note }) => {
    const { actor } = await take(ctx, alertId, 'note')
    await record(ctx, { alertId, kind: 'note', actorId: actor._id, note: requireNote(note, 'Write a note first.') })
    return null
  },
})

export const onMyDeskCount = staffQuery({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const { actor } = ctx
    const held = actor.layer === 'officer' ? await openForStaff(ctx, actor._id) : await openAtLayer(ctx, actor.layer)
    return held.filter((alert) => onMyDesk(actor, alert)).length
  },
})
