import { v } from 'convex/values'
import type { Severity } from './constants'
import { DOMAIN_LABELS, UNIT_LABELS } from './constants'
import { query } from './_generated/server'
import { allOpen } from './issues'

const PERIOD_LIMIT = 2000

const severityCounts = v.object({ critical: v.number(), high: v.number(), medium: v.number(), low: v.number() })
const ranked = v.array(v.object({ name: v.string(), count: v.number() }))

function top(counts: Map<string, number>) {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }))
}

export const periodSummary = query({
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
