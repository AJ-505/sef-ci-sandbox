import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import {
  LOG_CATEGORY_DOMAIN,
  LOG_CATEGORY_LABELS,
  LOG_CATEGORY_TOUCHPOINT,
  LOG_CATEGORY_UNIT,
  logCategory,
  severity,
  signalDomain,
  supportUnit,
  touchpointKey,
} from './constants'
import { LOG_CATEGORIES, RESTRICTED_CATEGORIES } from './constants'
import type { LogCategory, Severity } from './constants'
import { mayReadRestricted, mayReveal, keepNote, notifyOffice, redactDetail, requireActor, visibilityFor, audit } from './auth'
import { upsertIndicator } from './indicators'
import { raiseIssue } from './issues'

const DAY = 86_400_000
const SEARCH_LIMIT = 12
const FEED_LIMIT = 60
const DAILY_LIMIT = 200

export const categories = query({
  args: {},
  returns: v.array(
    v.object({
      value: logCategory,
      label: v.string(),
      unit: supportUnit,
      touchpoint: touchpointKey,
      domain: signalDomain,
      sensitive: v.boolean(),
    }),
  ),
  handler: async () =>
    LOG_CATEGORIES.map((value) => ({
      value,
      label: LOG_CATEGORY_LABELS[value],
      unit: LOG_CATEGORY_UNIT[value],
      touchpoint: LOG_CATEGORY_TOUCHPOINT[value],
      domain: LOG_CATEGORY_DOMAIN[value],
      sensitive: RESTRICTED_CATEGORIES.includes(value),
    })),
})

const studentRow = v.object({
  _id: v.id('students'),
  studentNumber: v.string(),
  fullName: v.string(),
  school: v.string(),
  programme: v.string(),
  yearOfStudy: v.number(),
})

export const findStudent = query({
  args: { term: v.string() },
  returns: v.array(studentRow),
  handler: async (ctx, { term }) => {
    const trimmed = term.trim()
    if (trimmed.length < 2) return []
    const byName = await ctx.db
      .query('students')
      .withSearchIndex('search_name', (q) => q.search('fullName', trimmed))
      .take(SEARCH_LIMIT)
    const byNumber = await ctx.db
      .query('students')
      .withIndex('by_student_number', (q) => q.eq('studentNumber', trimmed.toUpperCase()))
      .take(1)
    const seen = new Set<Id<'students'>>()
    return [...byNumber, ...byName]
      .filter((student) => !seen.has(student._id) && seen.add(student._id))
      .map((student) => ({
        _id: student._id,
        studentNumber: student.studentNumber,
        fullName: student.fullName,
        school: student.school,
        programme: student.programme,
        yearOfStudy: student.yearOfStudy,
      }))
  },
})

export const recentStudent = query({
  args: { token: v.string() },
  returns: v.array(
    v.object({
      studentId: v.id('students'),
      fullName: v.string(),
      studentNumber: v.string(),
      category: logCategory,
      at: v.number(),
    }),
  ),
  handler: async (ctx, { token }) => {
    const actor = await requireActor(ctx, token)
    const logs = await ctx.db
      .query('logs')
      .withIndex('by_recorded_by_occurred', (q) => q.eq('recordedBy', actor._id))
      .order('desc')
      .take(24)
    const seen = new Set<Id<'students'>>()
    const rows: Array<{ studentId: Id<'students'>; fullName: string; studentNumber: string; category: LogCategory; at: number }> = []
    for (const item of logs) {
      if (seen.has(item.studentId)) continue
      seen.add(item.studentId)
      const student = await ctx.db.get(item.studentId)
      if (!student) continue
      rows.push({
        studentId: item.studentId,
        fullName: student.fullName,
        studentNumber: student.studentNumber,
        category: item.category,
        at: item.occurredAt,
      })
      if (rows.length >= 6) break
    }
    return rows
  },
})

async function writeSignal(
  ctx: MutationCtx,
  input: {
    studentId: Id<'students'>
    category: LogCategory
    note: string
    occurredAt: number
    recordedBy: Id<'staff'>
    severity: Severity
    batchId?: string
  },
) {
  const stored = keepNote(input.category, input.note)
  const visibility = visibilityFor(input.category)
  const logId = await ctx.db.insert('logs', {
    studentId: input.studentId,
    category: input.category,
    occurredAt: input.occurredAt,
    recordedAt: Date.now(),
    recordedBy: input.recordedBy,
    unit: LOG_CATEGORY_UNIT[input.category],
    note: stored,
    visibility,
    batchId: input.batchId,
  })
  const signalId = await ctx.db.insert('signals', {
    studentId: input.studentId,
    source: LOG_CATEGORY_TOUCHPOINT[input.category],
    domain: LOG_CATEGORY_DOMAIN[input.category],
    title: LOG_CATEGORY_LABELS[input.category],
    detail: stored,
    severity: input.severity,
    occurredAt: input.occurredAt,
    visibility,
    recordedBy: input.recordedBy,
    logId,
  })
  return { signalId, logId, stored }
}

export const record = mutation({
  args: {
    token: v.string(),
    studentId: v.id('students'),
    category: logCategory,
    note: v.optional(v.string()),
    occurredAt: v.optional(v.number()),
  },
  returns: v.object({ logId: v.id('logs'), stored: v.boolean() }),
  handler: async (ctx, { token, studentId, category, note, occurredAt }) => {
    const actor = await requireActor(ctx, token)
    const student = await ctx.db.get(studentId)
    if (!student) throw new Error('That student is not on the register.')

    const result = await writeSignal(ctx, {
      studentId,
      category,
      note: note ?? '',
      occurredAt: occurredAt ?? Date.now(),
      recordedBy: actor._id,
      severity: 'low',
    })
    return { logId: result.logId, stored: result.stored.length > 0 }
  },
})

export const recordMany = mutation({
  args: {
    token: v.string(),
    studentIds: v.array(v.id('students')),
    category: logCategory,
    note: v.optional(v.string()),
    occurredAt: v.optional(v.number()),
  },
  returns: v.object({ recorded: v.number(), skipped: v.number() }),
  handler: async (ctx, { token, studentIds, category, note, occurredAt }) => {
    const actor = await requireActor(ctx, token)
    const at = occurredAt ?? Date.now()
    const batchId = `${actor._id}-${at}-${category}`
    let recorded = 0
    let skipped = 0
    for (const studentId of studentIds.slice(0, DAILY_LIMIT)) {
      const student = await ctx.db.get(studentId)
      if (!student) {
        skipped += 1
        continue
      }
      await writeSignal(ctx, { studentId, category, note: note ?? '', occurredAt: at, recordedBy: actor._id, severity: 'low', batchId })
      recorded += 1
    }
    return { recorded, skipped }
  },
})

export const raiseConcern = mutation({
  args: {
    token: v.string(),
    studentId: v.id('students'),
    category: logCategory,
    severity,
    note: v.string(),
  },
  returns: v.object({ alertId: v.union(v.id('alerts'), v.null()), opened: v.boolean() }),
  handler: async (ctx, { token, studentId, category, severity: level, note }) => {
    const actor = await requireActor(ctx, token)
    const student = await ctx.db.get(studentId)
    if (!student) throw new Error('That student is not on the register.')
    const trimmed = note.trim()
    if (!trimmed) throw new Error('Say what you noticed before you raise it.')

    const at = Date.now()
    const written = await writeSignal(ctx, {
      studentId,
      category,
      note: trimmed,
      occurredAt: at,
      recordedBy: actor._id,
      severity: level,
    })

    const unit = LOG_CATEGORY_UNIT[category]
    const indicatorId = await upsertIndicator(ctx, studentId, riskFor(category), level, trimmed, at)
    const concern = await raiseIssue(ctx, {
      studentId,
      indicatorId,
      type: riskFor(category),
      severity: level,
      summary: trimmed,
      at,
      raisedByStaffId: actor._id,
      raisedByNote: trimmed,
      source: category,
    })
    await ctx.db.patch(written.logId, {
      raisedConcern: true,
      alertId: concern.alertId ?? undefined,
    })
    await audit(ctx, {
      actorId: actor._id,
      action: 'raise_concern',
      subject: 'student',
      subjectId: studentId,
      studentId,
      detail: `Raised a ${level} concern about ${student.fullName} for ${unit}.`,
    })
    if (concern.opened && concern.alertId) {
      await notifyOffice(ctx, 'director', {
        kind: 'concern_received',
        alertId: concern.alertId,
        title: `${actor.fullName} raised a ${level} concern about ${student.fullName}`,
        body: trimmed,
      })
    }
    return { alertId: concern.alertId, opened: concern.opened }
  },
})

const RISK_BY_CATEGORY: Partial<Record<LogCategory, 'attendance' | 'academic' | 'wellbeing' | 'financial' | 'residence' | 'engagement'>> = {
  clinic_visit: 'wellbeing',
  counselling_session: 'wellbeing',
  chaplaincy_session: 'wellbeing',
  hall_welfare_check: 'residence',
  residence_visit: 'residence',
  conduct_note: 'wellbeing',
  work_study_shift: 'financial',
  registration: 'academic',
  attendance: 'attendance',
  sports_participation: 'engagement',
  club_activity: 'engagement',
  community_service: 'engagement',
  museum_visit: 'engagement',
  fig_orientation: 'engagement',
  mentor_meeting: 'engagement',
  career_guidance: 'academic',
}

function riskFor(category: LogCategory) {
  return RISK_BY_CATEGORY[category] ?? 'engagement'
}

const logRow = v.object({
  _id: v.id('logs'),
  studentId: v.id('students'),
  studentName: v.string(),
  category: logCategory,
  note: v.string(),
  occurredAt: v.number(),
  recordedBy: v.union(v.id('staff'), v.null()),
  recorderName: v.union(v.string(), v.null()),
  unit: supportUnit,
  restricted: v.boolean(),
  revealable: v.boolean(),
  raisedConcern: v.boolean(),
})

async function describeLogs(ctx: QueryCtx, logs: Doc<'logs'>[]): Promise<Array<Record<string, unknown>>> {
  const students = await Promise.all(logs.map((log) => ctx.db.get(log.studentId)))
  const staff = await Promise.all(logs.map((log) => (log.recordedBy ? ctx.db.get(log.recordedBy) : null)))
  return logs.map((log, index) => {
    const kept = redactDetail(log.note, log.visibility)
    return {
      _id: log._id,
      studentId: log.studentId,
      studentName: students[index]?.fullName ?? 'Unknown student',
      category: log.category,
      note: kept.detail,
      occurredAt: log.occurredAt,
      recordedBy: log.recordedBy ?? null,
      recorderName: staff[index]?.fullName ?? null,
      unit: log.unit,
      restricted: log.visibility === 'restricted',
      revealable: kept.redacted,
      raisedConcern: log.raisedConcern ?? false,
    }
  })
}

/**
 * A restricted note comes back only when the reader asks for it and says why.
 * The ask is the record: who read it, which row, and the reason given.
 */
export const revealNote = mutation({
  args: { token: v.string(), logId: v.id('logs'), reason: v.string() },
  returns: v.object({ note: v.string() }),
  handler: async (ctx, { token, logId, reason }) => {
    const actor = await requireActor(ctx, token)
    const log = await ctx.db.get(logId)
    if (!log) throw new ConvexError('That record is gone.')
    if (!mayReveal(actor, log.unit)) throw new ConvexError("Your office does not read this record.")
    const why = reason.trim()
    if (why.length < 8) throw new ConvexError('Write why you need to read this, in a few words.')
    const student = await ctx.db.get(log.studentId)
    await audit(ctx, {
      actorId: actor._id,
      action: 'reveal_restricted',
      subject: 'log',
      subjectId: logId,
      studentId: log.studentId,
      detail: `${actor.fullName} read a restricted ${log.category} note about ${student?.fullName ?? 'a student'}. Reason: ${why}`,
    })
    return { note: log.note }
  },
})

export const feed = query({
  args: { token: v.string(), unit: v.optional(supportUnit) },
  returns: v.array(logRow),
  handler: async (ctx, { token, unit }) => {
    const actor = await requireActor(ctx, token)
    const scope = unit ?? actor.unit ?? null
    const logs = scope
      ? await ctx.db
          .query('logs')
          .withIndex('by_unit_occurred', (q) => q.eq('unit', scope))
          .order('desc')
          .take(FEED_LIMIT)
      : await ctx.db.query('logs').withIndex('by_recorded_at').order('desc').take(FEED_LIMIT)
    const visible = logs.filter((log) => mayReadRestricted(actor, log.unit) || log.visibility === 'team')
    return (await describeLogs(ctx, visible)) as never
  },
})

export const mineToday = query({
  args: { token: v.string() },
  returns: v.object({ today: v.number(), week: v.number(), students: v.number(), lastAt: v.union(v.number(), v.null()) }),
  handler: async (ctx, { token }) => {
    const actor = await requireActor(ctx, token)
    const since = Date.now() - 7 * DAY
    const logs = await ctx.db
      .query('logs')
      .withIndex('by_recorded_by_occurred', (q) => q.eq('recordedBy', actor._id).gte('occurredAt', since))
      .take(DAILY_LIMIT)
    const startOfDay = new Date(Date.now() - (Date.now() % DAY)).getTime()
    return {
      today: logs.filter((log) => log.occurredAt >= startOfDay).length,
      week: logs.length,
      students: new Set(logs.map((log) => log.studentId)).size,
      lastAt: logs.length ? Math.max(...logs.map((log) => log.occurredAt)) : null,
    }
  },
})

export const forStudent = query({
  args: { token: v.string(), studentId: v.id('students') },
  returns: v.array(logRow),
  handler: async (ctx, { token, studentId }) => {
    const actor = await requireActor(ctx, token)
    const logs = await ctx.db
      .query('logs')
      .withIndex('by_student_occurred', (q) => q.eq('studentId', studentId))
      .order('desc')
      .take(FEED_LIMIT)
    const visible = logs.filter((log) => mayReadRestricted(actor, log.unit) || log.visibility === 'team')
    return (await describeLogs(ctx, visible)) as never
  },
})

