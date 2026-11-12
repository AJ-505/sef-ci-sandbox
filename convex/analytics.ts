import { v } from 'convex/values'
import { query } from './_generated/server'
import type { QueryCtx } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import { mayReveal, redactDetail, requireActor } from './auth'
import { electionInProgress, electionPhase } from './states'
import { supportUnit, touchpointKey, RISK_TYPES, SEVERITIES, SIGNAL_DOMAINS, SUPPORT_UNITS, TOUCHPOINT_KEYS } from './constants'

const DAY = 86_400_000
const LEVEL_ORDER = ['low', 'medium', 'high', 'critical'] as const
type Level = (typeof LEVEL_ORDER)[number]

const OPEN_ALERT_STATUSES = ['open', 'assigned', 'in_progress'] as const

function maxLevel(current: Level, next: Level): Level {
  return LEVEL_ORDER.indexOf(next) > LEVEL_ORDER.indexOf(current) ? next : current
}

function monthKey(timestamp: number): string {
  const date = new Date(timestamp)
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

function average(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

/**
 * Newest first, and for rows written in the same millisecond, by document id
 * descending. That is the order the created-at index already returns, so a
 * filtered read and an unfiltered one agree on which rows come first.
 */
function newestFirst<T extends { _id: string }>(when: (row: T) => number) {
  return (a: T, b: T) => {
    const diff = when(b) - when(a)
    if (diff !== 0) return diff
    return a._id < b._id ? 1 : -1
  }
}

/**
 * Every alert still on someone's desk. Reading it status by status keeps Convex
 * inside the index, so a resolved backlog never gets read at all.
 */
async function openAlerts(ctx: QueryCtx): Promise<Doc<'alerts'>[]> {
  const rows: Doc<'alerts'>[] = []
  for (const status of OPEN_ALERT_STATUSES) {
    const page = await ctx.db
      .query('alerts')
      .withIndex('by_status_and_resolved_at', (q) => q.eq('status', status))
      .collect()
    rows.push(...page)
  }
  return rows
}

async function riskByStudent(ctx: { db: any }): Promise<Map<Id<'students'>, Level>> {
  const indicators = await ctx.db
    .query('riskIndicators')
    .withIndex('by_active', (q: any) => q.eq('active', true))
    .collect()
  const map = new Map<Id<'students'>, Level>()
  for (const indicator of indicators) {
    const current = map.get(indicator.studentId) ?? 'low'
    map.set(indicator.studentId, maxLevel(current, indicator.level))
  }
  return map
}

export const overview = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireActor(ctx, token)
    const now = Date.now()
    const students = await ctx.db.query('students').collect()
    const alerts = await openAlerts(ctx)
    const actions = await ctx.db.query('supportActions').collect()
    const risk = await riskByStudent(ctx)

    const atRisk = students.filter((student) => {
      const level = risk.get(student._id)
      return level === 'high' || level === 'critical'
    })
    const critical = students.filter((student) => risk.get(student._id) === 'critical')

    const criticalAlerts = alerts.filter((alert) => alert.severity === 'critical')
    const completedActions = actions.filter((action) => action.status === 'completed')

    const surveySignals = await ctx.db
      .query('signals')
      .withIndex('by_source', (q) => q.eq('source', 'feedback_surveys'))
      .collect()
    const pulseSignals = surveySignals.filter(
      (signal) => signal.title.includes('pulse') && typeof signal.value === 'number',
    )
    const wellbeingIndex = average(pulseSignals.map((signal) => signal.value as number))

    const recentSignals = await ctx.db
      .query('signals')
      .withIndex('by_occurred_at', (q) => q.gt('occurredAt', now - 30 * DAY))
      .collect()
    const activeTouchpoints = new Set(recentSignals.map((signal) => signal.source))

    const housingIssues = await ctx.db.query('housingIssues').collect()
    const mentorRequests = await ctx.db.query('mentorRequests').collect()
    const elections = await ctx.db.query('elections').collect()
    const events = await ctx.db.query('studentEvents').collect()
    const openHousingIssues = housingIssues.filter((issue) => issue.status !== 'resolved')

    return {
      totalStudents: students.length,
      activeStudents: students.filter((student) => student.status === 'active').length,
      atRiskStudents: atRisk.length,
      criticalStudents: critical.length,
      openAlerts: alerts.length,
      criticalAlerts: criticalAlerts.length,
      resolutionRate: actions.length === 0 ? 0 : completedActions.length / actions.length,
      completedActions: completedActions.length,
      totalActions: actions.length,
      averageGpa: Math.round(average(students.map((student) => student.gpa)) * 100) / 100,
      wellbeingIndex: Math.round(wellbeingIndex),
      activeTouchpoints: activeTouchpoints.size,
      totalTouchpoints: TOUCHPOINT_KEYS.length,
      signalsLast30Days: recentSignals.length,
      openHousingIssues: openHousingIssues.length,
      criticalHousingIssues: openHousingIssues.filter((issue) => issue.severity === 'critical').length,
      pendingMentorRequests: mentorRequests.filter((request) => request.status === 'pending').length,
      liveElections: elections.filter((election) => electionInProgress(electionPhase(election, now))).length,
      upcomingEvents: events.filter((event) => event.startsAt > now).length,
    }
  },
})

export const schoolBreakdown = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireActor(ctx, token)
    const students = await ctx.db.query('students').collect()
    const alerts = await openAlerts(ctx)
    const risk = await riskByStudent(ctx)

    const alertsByStudent = new Map<Id<'students'>, number>()
    for (const alert of alerts) {
      alertsByStudent.set(alert.studentId, (alertsByStudent.get(alert.studentId) ?? 0) + 1)
    }

    const bySchool = new Map<string, Doc<'students'>[]>()
    for (const student of students) {
      const list = bySchool.get(student.school) ?? []
      list.push(student)
      bySchool.set(student.school, list)
    }

    return [...bySchool.entries()]
      .map(([school, members]) => {
        const atRisk = members.filter((student) => {
          const level = risk.get(student._id)
          return level === 'high' || level === 'critical'
        }).length
        const openAlerts = members.reduce((sum, student) => sum + (alertsByStudent.get(student._id) ?? 0), 0)
        return {
          school,
          students: members.length,
          atRisk,
          atRiskRate: members.length === 0 ? 0 : atRisk / members.length,
          openAlerts,
          averageGpa: Math.round(average(members.map((student) => student.gpa)) * 100) / 100,
        }
      })
      .sort((a, b) => b.students - a.students)
  },
})

export const touchpointStats = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireActor(ctx, token)
    const now = Date.now()
    return Promise.all(
      TOUCHPOINT_KEYS.map(async (source) => {
        const signals = await ctx.db
          .query('signals')
          .withIndex('by_source_occurred', (q) => q.eq('source', source))
          .collect()
        let negative = 0
        let lastAt = 0
        for (const signal of signals) {
          if (signal.severity === 'high' || signal.severity === 'critical') negative += 1
          if (signal.occurredAt > lastAt) lastAt = signal.occurredAt
        }
        return {
          source,
          count: signals.length,
          negative,
          lastAt,
          active: lastAt > now - 30 * DAY,
        }
      }),
    )
  },
})

export const signalTrend = query({
  args: { token: v.string(), months: v.optional(v.number()) },
  handler: async (ctx, { token, months }) => {
    await requireActor(ctx, token)
    const span = months ?? 12
    const now = Date.now()
    const buckets = new Map<string, Record<string, number>>()
    const keys: string[] = []
    const cursor = new Date(now)
    cursor.setUTCDate(1)
    for (let i = span - 1; i >= 0; i--) {
      const date = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() - i, 1))
      const key = monthKey(date.getTime())
      keys.push(key)
      buckets.set(key, {})
    }

    const first = Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() - (span - 1), 1)
    const signals = await ctx.db
      .query('signals')
      .withIndex('by_occurred_at', (q) => q.gte('occurredAt', first))
      .collect()

    for (const signal of signals) {
      const key = monthKey(signal.occurredAt)
      const bucket = buckets.get(key)
      if (!bucket) continue
      bucket[signal.domain] = (bucket[signal.domain] ?? 0) + 1
    }
    return keys.map((key) => ({
      month: key,
      academic: buckets.get(key)?.academic ?? 0,
      engagement: buckets.get(key)?.engagement ?? 0,
      wellbeing: buckets.get(key)?.wellbeing ?? 0,
      support: buckets.get(key)?.support ?? 0,
      financial: buckets.get(key)?.financial ?? 0,
      residence: buckets.get(key)?.residence ?? 0,
      co_curricular: buckets.get(key)?.co_curricular ?? 0,
    }))
  },
})

export const riskDistribution = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireActor(ctx, token)
    return Promise.all(
      RISK_TYPES.map(async (type) => {
        const rows = await ctx.db
          .query('riskIndicators')
          .withIndex('by_type', (q) => q.eq('type', type))
          .collect()
        const matching = rows.filter((indicator) => indicator.active)
        return {
          type,
          low: matching.filter((indicator) => indicator.level === 'low').length,
          medium: matching.filter((indicator) => indicator.level === 'medium').length,
          high: matching.filter((indicator) => indicator.level === 'high').length,
          critical: matching.filter((indicator) => indicator.level === 'critical').length,
          total: matching.length,
        }
      }),
    )
  },
})

export const alertFeed = query({
  args: { token: v.string(), limit: v.optional(v.number()), unit: v.optional(supportUnit), status: v.optional(v.string()) },
  handler: async (ctx, { token, limit, unit, status }) => {
    await requireActor(ctx, token)
    const page = limit ?? 40
    let alerts: Doc<'alerts'>[]
    if (status) {
      const wanted = status as Doc<'alerts'>['status']
      alerts = await ctx.db
        .query('alerts')
        .withIndex('by_status_and_resolved_at', (q) => q.eq('status', wanted))
        .collect()
      if (unit) alerts = alerts.filter((alert) => alert.assignedUnit === unit)
      alerts.sort(newestFirst<Doc<'alerts'>>((alert) => alert.createdAt))
    } else if (unit) {
      alerts = await ctx.db
        .query('alerts')
        .withIndex('by_unit', (q) => q.eq('assignedUnit', unit))
        .collect()
      alerts.sort(newestFirst<Doc<'alerts'>>((alert) => alert.createdAt))
    } else {
      alerts = await ctx.db.query('alerts').withIndex('by_created_at').order('desc').take(page)
    }
    const capped = alerts.slice(0, page)

    const students = await Promise.all(capped.map((alert) => ctx.db.get(alert.studentId)))
    const actionRows = await Promise.all(
      capped.map((alert) =>
        ctx.db
          .query('supportActions')
          .withIndex('by_alert', (q) => q.eq('alertId', alert._id))
          .collect(),
      ),
    )
    const actionByAlert = new Map<Id<'alerts'>, Doc<'supportActions'>>()
    capped.forEach((alert, index) => {
      const rows = actionRows[index]
      if (rows.length > 0) actionByAlert.set(alert._id, rows[rows.length - 1])
    })

    return capped.map((alert, index) => {
      const student = students[index]
      const action = actionByAlert.get(alert._id)
      return {
        _id: alert._id,
        type: alert.type,
        severity: alert.severity,
        status: alert.status,
        assignedUnit: alert.assignedUnit,
        summary: alert.summary,
        createdAt: alert.createdAt,
        studentId: alert.studentId,
        studentName: student?.fullName ?? 'Unknown',
        studentNumber: student?.studentNumber ?? '',
        school: student?.school ?? '',
        programme: student?.programme ?? '',
        actionStatus: action?.status ?? null,
        actionTitle: action?.title ?? null,
      }
    })
  },
})

export const supportActionFeed = query({
  args: { token: v.string(), limit: v.optional(v.number()), unit: v.optional(supportUnit), status: v.optional(v.string()) },
  handler: async (ctx, { token, limit, unit, status }) => {
    await requireActor(ctx, token)
    const page = limit ?? 60
    let actions: Doc<'supportActions'>[]
    if (status) {
      const wanted = status as Doc<'supportActions'>['status']
      actions = await ctx.db.query('supportActions').withIndex('by_status', (q) => q.eq('status', wanted)).collect()
      if (unit) actions = actions.filter((action) => action.unit === unit)
      actions.sort(newestFirst<Doc<'supportActions'>>((action) => action.openedAt))
    } else if (unit) {
      actions = await ctx.db.query('supportActions').withIndex('by_unit', (q) => q.eq('unit', unit)).collect()
      actions.sort(newestFirst<Doc<'supportActions'>>((action) => action.openedAt))
    } else {
      actions = await ctx.db.query('supportActions').withIndex('by_opened_at').order('desc').take(page)
    }
    const capped = actions.slice(0, page)

    const students = await Promise.all(capped.map((action) => ctx.db.get(action.studentId)))
    return capped.map((action, index) => {
      const student = students[index]
      return {
        _id: action._id,
        unit: action.unit,
        title: action.title,
        status: action.status,
        notes: action.notes,
        outcome: action.outcome ?? null,
        openedAt: action.openedAt,
        closedAt: action.closedAt ?? null,
        studentId: action.studentId,
        studentName: student?.fullName ?? 'Unknown',
        studentNumber: student?.studentNumber ?? '',
        school: student?.school ?? '',
      }
    })
  },
})

export const supportPipeline = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireActor(ctx, token)
    return Promise.all(
      SUPPORT_UNITS.map(async (unit) => {
        const actions = await ctx.db.query('supportActions').withIndex('by_unit', (q) => q.eq('unit', unit)).collect()
        return {
          unit,
          pending: actions.filter((action) => action.status === 'pending').length,
          active: actions.filter((action) => action.status === 'active').length,
          completed: actions.filter((action) => action.status === 'completed').length,
          declined: actions.filter((action) => action.status === 'declined').length,
          total: actions.length,
        }
      }),
    )
  },
})

export const topRiskStudents = query({
  args: { token: v.string(), limit: v.optional(v.number()) },
  handler: async (ctx, { token, limit }) => {
    await requireActor(ctx, token)
    const students = await ctx.db.query('students').collect()
    const indicators = await ctx.db
      .query('riskIndicators')
      .withIndex('by_active', (q) => q.eq('active', true))
      .collect()
    const alerts = await openAlerts(ctx)

    const scoreByStudent = new Map<Id<'students'>, { score: number; level: Level; count: number }>()
    for (const indicator of indicators) {
      const entry = scoreByStudent.get(indicator.studentId) ?? { score: 0, level: 'low' as Level, count: 0 }
      entry.score = Math.max(entry.score, indicator.score)
      entry.level = maxLevel(entry.level, indicator.level)
      entry.count += 1
      scoreByStudent.set(indicator.studentId, entry)
    }

    const openAlertsByStudent = new Map<Id<'students'>, number>()
    for (const alert of alerts) {
      openAlertsByStudent.set(alert.studentId, (openAlertsByStudent.get(alert.studentId) ?? 0) + 1)
    }

    return students
      .map((student) => {
        const entry = scoreByStudent.get(student._id)
        return {
          _id: student._id,
          fullName: student.fullName,
          studentNumber: student.studentNumber,
          school: student.school,
          programme: student.programme,
          yearOfStudy: student.yearOfStudy,
          gpa: student.gpa,
          status: student.status,
          riskLevel: entry?.level ?? ('low' as Level),
          riskScore: entry?.score ?? 0,
          indicatorCount: entry?.count ?? 0,
          openAlerts: openAlertsByStudent.get(student._id) ?? 0,
        }
      })
      .filter((student) => student.riskLevel !== 'low')
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, limit ?? 12)
  },
})

export const studentDirectory = query({
  args: {
    token: v.string(),
    search: v.optional(v.string()),
    school: v.optional(v.string()),
    status: v.optional(v.string()),
    riskLevel: v.optional(v.string()),
  },
  handler: async (ctx, { token, search, school, status, riskLevel }) => {
    await requireActor(ctx, token)
    let students: Doc<'students'>[]
    if (school) {
      students = await ctx.db.query('students').withIndex('by_school', (q) => q.eq('school', school)).collect()
    } else if (status) {
      students = await ctx.db
        .query('students')
        .withIndex('by_status', (q) => q.eq('status', status as Doc<'students'>['status']))
        .collect()
    } else {
      students = await ctx.db.query('students').collect()
    }
    const risk = await riskByStudent(ctx)

    if (school) students = students.filter((student) => student.school === school)
    if (status) students = students.filter((student) => student.status === status)
    if (search) {
      const needle = search.trim().toLowerCase()
      students = students.filter(
        (student) =>
          student.fullName.toLowerCase().includes(needle) ||
          student.studentNumber.toLowerCase().includes(needle) ||
          student.programme.toLowerCase().includes(needle),
      )
    }
    if (riskLevel) {
      students = students.filter((student) => (risk.get(student._id) ?? 'low') === riskLevel)
    }

    return students
      .map((student) => ({
        _id: student._id,
        fullName: student.fullName,
        studentNumber: student.studentNumber,
        email: student.email,
        school: student.school,
        programme: student.programme,
        yearOfStudy: student.yearOfStudy,
        cohort: student.cohort,
        status: student.status,
        gpa: student.gpa,
        residence: student.residence,
        onFinancialAid: student.onFinancialAid,
        riskLevel: risk.get(student._id) ?? ('low' as Level),
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
  },
})

export const facets = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireActor(ctx, token)
    const students = await ctx.db.query('students').collect()
    return {
      schools: [...new Set(students.map((student) => student.school))].sort(),
      cohorts: [...new Set(students.map((student) => student.cohort))].sort(),
      domains: SIGNAL_DOMAINS,
      levels: SEVERITIES,
    }
  },
})

export const studentProfile = query({
  args: { token: v.string(), studentId: v.id('students') },
  handler: async (ctx, { token, studentId }) => {
    const actor = await requireActor(ctx, token)
    const student = await ctx.db.get(studentId)
    if (!student) return null

    const signals = await ctx.db
      .query('signals')
      .withIndex('by_student_occurred', (q) => q.eq('studentId', studentId))
      .order('desc')
      .collect()
    const indicators = await ctx.db.query('riskIndicators').withIndex('by_student', (q) => q.eq('studentId', studentId)).collect()
    const alerts = await ctx.db.query('alerts').withIndex('by_student', (q) => q.eq('studentId', studentId)).order('desc').collect()
    const actions = await ctx.db.query('supportActions').withIndex('by_student', (q) => q.eq('studentId', studentId)).collect()

    const domainCounts: Record<string, number> = {}
    for (const signal of signals) {
      domainCounts[signal.domain] = (domainCounts[signal.domain] ?? 0) + 1
    }

    const visibleSignals = await Promise.all(
      signals.map(async (signal) => {
        const kept = redactDetail(signal.detail, signal.visibility)
        let revealable = false
        if (kept.redacted && signal.logId) {
          const log = await ctx.db.get(signal.logId)
          if (log) revealable = mayReveal(actor, log.unit)
        }
        return { ...signal, detail: kept.detail, redacted: kept.redacted, revealable }
      }),
    )

    return {
      student,
      signals: visibleSignals,
      indicators,
      alerts,
      actions,
      domainCounts,
      touchpoints: [...new Set(signals.map((signal) => signal.source))],
      riskLevel: indicators.reduce<Level>(
        (acc, indicator) => (indicator.active ? maxLevel(acc, indicator.level) : acc),
        'low',
      ),
    }
  },
})

const TOUCHPOINT_SCAN = 3000
const THIRTY_DAYS = 30 * 86_400_000

/**
 * A hub is a place where students are seen, so it has to say how many it has
 * seen. This is the difference between a page that displays activity and a
 * source that produces the record.
 */
export const touchpointCoverage = query({
  args: { token: v.string(), sources: v.array(touchpointKey) },
  returns: v.array(
    v.object({
      source: touchpointKey,
      contacts: v.number(),
      students: v.number(),
      last30Days: v.number(),
      lastAt: v.union(v.number(), v.null()),
    }),
  ),
  handler: async (ctx, { token, sources }) => {
    await requireActor(ctx, token)
    const cutoff = Date.now() - THIRTY_DAYS
    const rows = []
    for (const source of sources) {
      const signals = await ctx.db
        .query('signals')
        .withIndex('by_source_occurred', (q) => q.eq('source', source))
        .order('desc')
        .take(TOUCHPOINT_SCAN)
      const all = new Set(signals.map((signal) => signal.studentId))
      const recent = new Set(signals.filter((signal) => signal.occurredAt >= cutoff).map((signal) => signal.studentId))
      rows.push({
        source,
        contacts: signals.length,
        students: all.size,
        last30Days: recent.size,
        lastAt: signals.length > 0 ? signals[0].occurredAt : null,
      })
    }
    return rows
  },
})

export const directorySummary = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    await requireActor(ctx, token)
    const students = await ctx.db.query('students').collect()
    const risk = await riskByStudent(ctx)
    const counts = { low: 0, medium: 0, high: 0, critical: 0 }
    for (const student of students) {
      const level = risk.get(student._id) ?? 'low'
      counts[level] += 1
    }
    return counts
  },
})

export const touchpointDetail = query({
  args: { token: v.string(), source: touchpointKey, limit: v.optional(v.number()) },
  handler: async (ctx, { token, source, limit }) => {
    const actor = await requireActor(ctx, token)
    const recent = await ctx.db
      .query('signals')
      .withIndex('by_source_occurred', (q) => q.eq('source', source))
      .order('desc')
      .take(limit ?? 25)
    const students = new Map<Id<'students'>, Doc<'students'>>()
    for (const signal of recent) {
      if (!students.has(signal.studentId)) {
        const student = await ctx.db.get(signal.studentId)
        if (student) students.set(signal.studentId, student)
      }
    }
    const counts = { low: 0, medium: 0, high: 0, critical: 0 }
    for (const signal of recent) counts[signal.severity] += 1
    return {
      source,
      recent: await Promise.all(
        recent.map(async (signal) => {
          const kept = redactDetail(signal.detail, signal.visibility)
          let revealable = false
          if (kept.redacted && signal.logId) {
            const log = await ctx.db.get(signal.logId)
            if (log) revealable = mayReveal(actor, log.unit)
          }
          return {
            ...signal,
            detail: kept.detail,
            redacted: kept.redacted,
            revealable,
            studentName: students.get(signal.studentId)?.fullName ?? 'Unknown',
            studentNumber: students.get(signal.studentId)?.studentNumber ?? '',
          }
        }),
      ),
      counts,
    }
  },
})
