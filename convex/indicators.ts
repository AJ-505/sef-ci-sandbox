import type { Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import type { RiskType, Severity } from './constants'

const SCORE_BY_SEVERITY: Record<Severity, number> = { low: 20, medium: 45, high: 70, critical: 90 }
const RANK_BY_SEVERITY: Record<Severity, number> = { low: 0, medium: 1, high: 2, critical: 3 }

/**
 * One live risk per student and type. A new finding raises the level and the
 * score, and never lowers them, so a quieter week does not erase the history.
 */
export async function upsertIndicator(
  ctx: MutationCtx,
  studentId: Id<'students'>,
  riskType: RiskType,
  severity: Severity,
  rationale: string,
  detectedAt: number,
): Promise<Id<'riskIndicators'>> {
  const existing = await ctx.db
    .query('riskIndicators')
    .withIndex('by_student', (q) => q.eq('studentId', studentId))
    .take(50)
  const current = existing.find((indicator) => indicator.active && indicator.type === riskType)
  const score = SCORE_BY_SEVERITY[severity]
  if (current) {
    const level = RANK_BY_SEVERITY[severity] > RANK_BY_SEVERITY[current.level] ? severity : current.level
    await ctx.db.patch(current._id, {
      level,
      score: Math.max(current.score, score),
      rationale,
      detectedAt,
      active: true,
    })
    return current._id
  }
  return await ctx.db.insert('riskIndicators', {
    studentId,
    type: riskType,
    level: severity,
    score,
    rationale,
    detectedAt,
    active: true,
  })
}

/**
 * A risk that has been solved is no longer live. The row stays as the
 * record of what was found, but it stops counting towards what the student
 * looks like today.
 */
export async function deactivateIndicators(
  ctx: MutationCtx,
  studentId: Id<'students'>,
  riskType: RiskType,
): Promise<number> {
  const rows = await ctx.db
    .query('riskIndicators')
    .withIndex('by_student', (q) => q.eq('studentId', studentId))
    .take(50)
  let closed = 0
  for (const row of rows) {
    if (!row.active || row.type !== riskType) continue
    await ctx.db.patch(row._id, { active: false })
    closed += 1
  }
  return closed
}
