import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import type { RiskType, Severity } from './constants'
import { upsertIndicator } from './indicators'
import { raiseIssue } from './issues'

export interface Finding {
  studentId: Id<'students'>
  type: RiskType
  severity: Severity
  summary: string
  at: number
  raisedByStaffId?: Id<'staff'>
  raisedByNote?: string
  source?: string
}

export type Answer = Pick<Doc<'sourceResponses'>, 'domain' | 'risk' | 'severity' | 'title' | 'detail' | 'value' | 'submittedAt'>

export async function recordFinding(ctx: MutationCtx, finding: Finding) {
  const indicatorId = await upsertIndicator(ctx, finding.studentId, finding.type, finding.severity, finding.summary, finding.at)
  return raiseIssue(ctx, { ...finding, indicatorId })
}

export async function publishAnswer(ctx: MutationCtx, source: Doc<'dataSources'>, studentId: Id<'students'>, answer: Answer) {
  await ctx.db.insert('signals', {
    studentId,
    source: source.touchpoint,
    domain: answer.domain,
    title: answer.title,
    detail: answer.detail,
    value: answer.value,
    severity: answer.severity,
    occurredAt: answer.submittedAt,
    dataSourceId: source._id,
  })
  if (!answer.risk || answer.severity === 'low') return
  await recordFinding(ctx, {
    studentId,
    type: answer.risk,
    severity: answer.severity,
    summary: answer.detail,
    at: answer.submittedAt,
    source: source.name,
  })
}
