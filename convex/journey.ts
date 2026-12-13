import { v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'
import { staffQuery } from './access'
import { OPEN_ALERT_STATUSES } from './constants'
import type { Severity, TouchpointKey } from './constants'
import { employabilityOf } from './employability'
import { WEEKS, feedFor } from './feeds'
import type { FeedStat, FeedView } from './feeds'
import { readableSignals } from './privacy'
import { isSerious, worseSeverity } from './severity'

const DAY = 86_400_000
const WEEK = 7 * DAY
const SIGNAL_LIMIT = 300

type Readable = Awaited<ReturnType<typeof readableSignals<Doc<'signals'>>>>[number]

export interface JourneyEvent {
  at: number
  title: string
  detail: string
  origin: 'record' | 'feed'
  severity: Severity | null
  redacted: boolean
  revealable: boolean
  logId: Id<'logs'> | null
}

interface Realities {
  signals: Readable[]
  hall: { name: string; room: string; checkInAt: number } | null
  mentor: { name: string; sessions: number; focus: string; lastSessionAt: number | null } | null
  housing: Doc<'housingIssues'>[]
  attendance: number | null
}

function weekIndex(at: number, day: number): number {
  return WEEKS - 1 - Math.floor((day + DAY - at) / WEEK)
}

function replaceStat(stats: FeedStat[], label: string, next: FeedStat): FeedStat[] {
  const found = stats.some((stat) => stat.label === label)
  return found ? stats.map((stat) => (stat.label === label ? next : stat)) : [next, ...stats]
}

function realStats(view: FeedView, real: Realities): Pick<FeedView, 'headline' | 'stats'> {
  if (view.key === 'residence_life' && real.hall) {
    const stats = replaceStat(replaceStat(view.stats, 'Hall', { label: 'Hall', value: real.hall.name, tone: 'neutral' }), 'Room', {
      label: 'Room',
      value: real.hall.room,
      tone: 'neutral',
    })
    const open = real.housing.filter((issue) => issue.status !== 'resolved').length
    return {
      headline: `${real.hall.name}, room ${real.hall.room}`,
      stats: replaceStat(stats, 'Open housing issues', { label: 'Open housing issues', value: String(open), tone: open ? 'warn' : 'good' }),
    }
  }
  if (view.key === 'mentoring' && real.mentor) {
    const stats = replaceStat(
      replaceStat(view.stats, 'Mentor', { label: 'Mentor', value: real.mentor.name, tone: 'neutral' }),
      'Sessions',
      { label: 'Sessions', value: String(real.mentor.sessions), tone: real.mentor.sessions >= 3 ? 'good' : 'neutral' },
    )
    return {
      headline: `${real.mentor.name} · ${real.mentor.sessions} sessions`,
      stats: replaceStat(stats, 'Focus', { label: 'Focus', value: real.mentor.focus, tone: 'neutral' }),
    }
  }
  if (view.key === 'sis' && real.attendance !== null) {
    const value = Math.round(real.attendance)
    return {
      headline: view.headline.replace(/\d+% attendance/, `${value}% attendance`),
      stats: replaceStat(view.stats, 'Attendance', {
        label: 'Attendance',
        value: `${value}%`,
        tone: value >= 85 ? 'good' : value >= 75 ? 'warn' : 'bad',
      }),
    }
  }
  return { headline: view.headline, stats: view.stats }
}

function realEvents(key: TouchpointKey, real: Realities): JourneyEvent[] {
  const records: JourneyEvent[] = real.signals
    .filter((signal) => signal.source === key)
    .map((signal) => ({
      at: signal.occurredAt,
      title: signal.title,
      detail: signal.detail,
      origin: 'record',
      severity: signal.severity,
      redacted: signal.redacted,
      revealable: signal.revealable,
      logId: signal.logId ?? null,
    }))
  if (key === 'residence_life') {
    for (const issue of real.housing) {
      records.push({
        at: issue.reportedAt,
        title: issue.title,
        detail: issue.detail,
        origin: 'record',
        severity: issue.severity,
        redacted: false,
        revealable: false,
        logId: null,
      })
    }
  }
  if (key === 'mentoring' && real.mentor?.lastSessionAt) {
    records.push({
      at: real.mentor.lastSessionAt,
      title: 'Mentor session',
      detail: `One-to-one with ${real.mentor.name}.`,
      origin: 'record',
      severity: null,
      redacted: false,
      revealable: false,
      logId: null,
    })
  }
  return records
}

function touchpointOf(view: FeedView, real: Realities, day: number) {
  const records = realEvents(view.key, real)
  const feedEvents: JourneyEvent[] = view.events.map((event) => ({
    ...event,
    detail: view.confidential ? '' : event.detail,
    origin: 'feed',
    severity: null,
    redacted: view.confidential,
    revealable: false,
    logId: null,
  }))
  const events = [...records, ...feedEvents].sort((a, b) => b.at - a.at)
  const weekly = [...view.weekly]
  for (const record of records) {
    const index = weekIndex(record.at, day)
    if (index >= 0 && index < WEEKS) weekly[index] += 1
  }
  const recent = records.filter((record) => record.at > day - 30 * DAY && record.severity && isSerious(record.severity))
  const flag = recent.reduce<Severity | null>((worst, record) => (record.severity ? worseSeverity(worst ?? 'low', record.severity) : worst), null)
  return {
    key: view.key,
    confidential: view.confidential,
    contacts: view.contacts + records.length,
    records: records.length,
    weekly,
    series: view.series,
    facts: view.facts,
    flag,
    lastAt: events.length > 0 ? events[0].at : null,
    events: events.slice(0, 12),
    ...realStats(view, real),
  }
}

async function realitiesOf(ctx: QueryCtx & { actor: Doc<'staff'> }, studentId: Id<'students'>): Promise<Realities> {
  const signals = await ctx.db
    .query('signals')
    .withIndex('by_student_occurred', (q) => q.eq('studentId', studentId))
    .order('desc')
    .take(SIGNAL_LIMIT)
  const placements = await ctx.db
    .query('residenceAssignments')
    .withIndex('by_student', (q) => q.eq('studentId', studentId))
    .take(10)
  const placement = placements.find((row) => row.active) ?? null
  const hostel = placement ? await ctx.db.get(placement.hostelId) : null
  const pairings = await ctx.db
    .query('mentorAssignments')
    .withIndex('by_student', (q) => q.eq('studentId', studentId))
    .take(10)
  const pairing = pairings.find((row) => row.status === 'active' || row.status === 'matched') ?? pairings[0] ?? null
  const mentor = pairing ? await ctx.db.get(pairing.mentorId) : null
  const housing = await ctx.db
    .query('housingIssues')
    .withIndex('by_student', (q) => q.eq('studentId', studentId))
    .take(20)
  const attendance = await ctx.db
    .query('attendance')
    .withIndex('by_student_period', (q) => q.eq('studentId', studentId))
    .order('desc')
    .first()
  return {
    signals: await readableSignals(ctx, ctx.actor, signals),
    hall: placement && hostel ? { name: hostel.name, room: placement.room, checkInAt: placement.checkInAt } : null,
    mentor:
      pairing && mentor
        ? { name: mentor.fullName, sessions: pairing.sessions, focus: pairing.focus, lastSessionAt: pairing.lastSessionAt ?? null }
        : null,
    housing,
    attendance: attendance?.percentage ?? null,
  }
}

export const studentJourney = staffQuery({
  args: { studentId: v.id('students'), day: v.number() },
  handler: async (ctx, { studentId, day }) => {
    const student = await ctx.db.get(studentId)
    if (!student) return null
    const feed = feedFor(student, day)
    const real = await realitiesOf(ctx, studentId)
    const indicators = await ctx.db
      .query('riskIndicators')
      .withIndex('by_student', (q) => q.eq('studentId', studentId))
      .take(20)
    const alerts = await ctx.db
      .query('alerts')
      .withIndex('by_student', (q) => q.eq('studentId', studentId))
      .order('desc')
      .take(20)
    const actions = await ctx.db
      .query('supportActions')
      .withIndex('by_student', (q) => q.eq('studentId', studentId))
      .order('desc')
      .take(20)
    const active = indicators.filter((indicator) => indicator.active)
    return {
      student,
      week: feed.week,
      semesterStart: feed.semesterStart,
      riskLevel: active.reduce<Severity>((worst, indicator) => worseSeverity(worst, indicator.level), 'low'),
      indicators: active.map(({ type, level, score, rationale }) => ({ type, level, score, rationale })),
      issues: alerts
        .filter((alert) => OPEN_ALERT_STATUSES.includes(alert.status))
        .map(({ _id, type, severity, status, layer, summary, dueAt }) => ({ _id, type, severity, status, layer, summary, dueAt })),
      actions: actions.map(({ _id, title, unit, status, outcome }) => ({ _id, title, unit, status, outcome: outcome ?? null })),
      employability: employabilityOf(student, feed),
      touchpoints: feed.views.map((view) => touchpointOf(view, real, day)),
    }
  },
})
