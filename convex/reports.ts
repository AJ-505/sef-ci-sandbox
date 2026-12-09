import { v } from 'convex/values'
import { staffQuery } from './access'
import type { Severity } from './constants'
import { DOMAIN_LABELS, UNIT_LABELS } from './constants'
import { allOpen } from './issues'
import { isSerious } from './severity'

const PERIOD_LIMIT = 2000
const COVERAGE_SIGNAL_LIMIT = 12000

const severityCounts = v.object({ critical: v.number(), high: v.number(), medium: v.number(), low: v.number() })
const ranked = v.array(v.object({ name: v.string(), count: v.number() }))

function top(counts: Map<string, number>) {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }))
}

export const periodSummary = staffQuery({
  args: { from: v.number(), to: v.number() },
  returns: v.object({
    raised: v.number(),
    bySeverity: severityCounts,
    solved: v.number(),
    openNow: v.number(),
    withVc: v.number(),
    noticed: v.number(),
    topAreas: ranked,
    topUnits: ranked,
  }),
  handler: async (ctx, { from, to }) => {
    const raised = await ctx.db
      .query('alerts')
      .withIndex('by_created_at', (q) => q.gte('createdAt', from).lte('createdAt', to))
      .take(PERIOD_LIMIT)
    const solved = await ctx.db
      .query('alerts')
      .withIndex('by_status_and_resolved_at', (q) => q.eq('status', 'resolved').gte('resolvedAt', from).lte('resolvedAt', to))
      .take(PERIOD_LIMIT)
    const open = await allOpen(ctx)
    const noticed = await ctx.db
      .query('signals')
      .withIndex('by_occurred_at', (q) => q.gte('occurredAt', from).lte('occurredAt', to))
      .take(PERIOD_LIMIT * 5)

    const bySeverity: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 }
    for (const alert of raised) bySeverity[alert.severity] += 1

    const areas = new Map<string, number>()
    for (const signal of noticed) {
      const name = DOMAIN_LABELS[signal.domain]
      areas.set(name, (areas.get(name) ?? 0) + 1)
    }

    const units = new Map<string, number>()
    for (const alert of raised) {
      const name = UNIT_LABELS[alert.assignedUnit]
      units.set(name, (units.get(name) ?? 0) + 1)
    }

    return {
      raised: raised.length,
      bySeverity,
      solved: solved.length,
      openNow: open.length,
      withVc: open.filter((alert) => alert.layer === 'vc').length,
      noticed: noticed.length,
      topAreas: top(areas),
      topUnits: top(units),
    }
  },
})

const coverageRow = v.object({
  school: v.string(),
  year: v.number(),
  enrolled: v.number(),
  reached: v.number(),
  openConcerns: v.number(),
  highRisk: v.number(),
})

/**
 * Coverage answers the question the Dean asks: of the students we are
 * responsible for, how many did we actually see this period? A school with
 * a low number is not calm, it is unwatched.
 */
export const coverage = staffQuery({
  args: { from: v.number(), to: v.number() },
  returns: v.object({
    rows: v.array(coverageRow),
    totals: v.object({
      enrolled: v.number(),
      reached: v.number(),
      openConcerns: v.number(),
      highRisk: v.number(),
    }),
    scanned: v.number(),
  }),
  handler: async (ctx, { from, to }) => {
    const students = await ctx.db.query('students').collect()
    const signals = await ctx.db
      .query('signals')
      .withIndex('by_occurred_at', (q) => q.gte('occurredAt', from).lte('occurredAt', to))
      .take(COVERAGE_SIGNAL_LIMIT)
    const indicators = await ctx.db
      .query('riskIndicators')
      .withIndex('by_active', (q) => q.eq('active', true))
      .collect()
    const alerts = await ctx.db.query('alerts').collect()

    const reached = new Set(signals.map((signal) => signal.studentId))
    const highRisk = new Set(
      indicators.filter((item) => isSerious(item.level)).map((item) => item.studentId),
    )
    const openFor = new Set(alerts.filter((alert) => alert.status !== 'resolved').map((alert) => alert.studentId))

    const rows = new Map<string, { school: string; year: number; enrolled: number; reached: number; openConcerns: number; highRisk: number }>()
    for (const student of students) {
      const key = `${student.school}|${student.yearOfStudy}`
      const row = rows.get(key) ?? {
        school: student.school,
        year: student.yearOfStudy,
        enrolled: 0,
        reached: 0,
        openConcerns: 0,
        highRisk: 0,
      }
      row.enrolled += 1
      if (reached.has(student._id)) row.reached += 1
      if (openFor.has(student._id)) row.openConcerns += 1
      if (highRisk.has(student._id)) row.highRisk += 1
      rows.set(key, row)
    }
    const ordered = [...rows.values()].sort(
      (a, b) => a.school.localeCompare(b.school) || a.year - b.year,
    )
    return {
      rows: ordered,
      totals: ordered.reduce(
        (sum, row) => ({
          enrolled: sum.enrolled + row.enrolled,
          reached: sum.reached + row.reached,
          openConcerns: sum.openConcerns + row.openConcerns,
          highRisk: sum.highRisk + row.highRisk,
        }),
        { enrolled: 0, reached: 0, openConcerns: 0, highRisk: 0 },
      ),
      scanned: signals.length,
    }
  },
})
