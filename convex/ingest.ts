import { v } from 'convex/values'
import { internalMutation, internalQuery } from './_generated/server'
import type { MutationCtx } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import type { Severity } from './constants'
import { classify, resolveIdentity } from './classification'
import { raiseIssue } from './issues'
import type { ClassifyContext, FieldMapping, RawAnswer } from './classification'

const incomingResponse = v.object({
  externalId: v.string(),
  submittedAt: v.number(),
  answers: v.array(v.object({ question: v.string(), answer: v.string() })),
  responderEmail: v.optional(v.string()),
  responderName: v.optional(v.string()),
  raw: v.optional(v.any()),
})

const SCORE_BY_SEVERITY: Record<Severity, number> = { low: 20, medium: 45, high: 70, critical: 90 }
const RANK_BY_SEVERITY: Record<Severity, number> = { low: 0, medium: 1, high: 2, critical: 3 }

interface IncomingResponse {
  externalId: string
  submittedAt: number
  answers: RawAnswer[]
  responderEmail?: string
  responderName?: string
  raw?: unknown
}

interface IngestStats {
  fetched: number
  inserted: number
  skipped: number
  signals: number
  needsReview: number
}

async function matchStudent(
  ctx: MutationCtx,
  identity: { studentNumber?: string; email?: string },
  incoming: IncomingResponse,
): Promise<Doc<'students'> | null> {
  if (identity.studentNumber) {
    const student = await ctx.db
      .query('students')
      .withIndex('by_student_number', (q) => q.eq('studentNumber', identity.studentNumber as string))
      .first()
    if (student) return student
  }
  const email = identity.email ?? incoming.responderEmail?.toLowerCase()
  if (email) {
    const student = await ctx.db.query('students').withIndex('by_email', (q) => q.eq('email', email)).first()
    if (student) return student
  }
  return null
}

async function upsertIndicator(
  ctx: MutationCtx,
  studentId: Id<'students'>,
  riskType: NonNullable<ReturnType<typeof classify>['risk']>,
  severity: Severity,
  rationale: string,
  detectedAt: number,
): Promise<Id<'riskIndicators'>> {
  const existing = await ctx.db
    .query('riskIndicators')
    .withIndex('by_student', (q) => q.eq('studentId', studentId))
    .collect()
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

async function publishResponses(
  ctx: MutationCtx,
  source: Doc<'dataSources'>,
  incoming: IncomingResponse[],
): Promise<IngestStats> {
  const stats: IngestStats = { fetched: incoming.length, inserted: 0, skipped: 0, signals: 0, needsReview: 0 }
  const mapping = source.fieldMapping as FieldMapping[]
  const context: ClassifyContext = { sourceName: source.name, defaultDomain: source.defaultDomain }
  let lastResponseAt = source.lastResponseAt ?? 0

  for (const item of incoming) {
    const existing = await ctx.db
      .query('sourceResponses')
      .withIndex('by_source_external', (q) => q.eq('sourceId', source._id).eq('externalId', item.externalId))
      .first()
    if (existing) {
      stats.skipped += 1
      continue
    }

    const identity = resolveIdentity(item.answers, mapping)
    const student = await matchStudent(ctx, identity, item)
    const classification = classify(item.answers, mapping, context)
    const needsReview = !student || (classification.confidence < 0.5 && classification.severity !== 'low')
    const status = needsReview ? 'needs_review' : 'classified'

    await ctx.db.insert('sourceResponses', {
      sourceId: source._id,
      externalId: item.externalId,
      submittedAt: item.submittedAt,
      responderEmail: item.responderEmail ?? identity.email,
      responderName: item.responderName ?? identity.name,
      studentNumber: identity.studentNumber,
      answers: item.answers,
      raw: item.raw,
      domain: classification.domain,
      risk: classification.risk,
      severity: classification.severity,
      title: classification.title,
      detail: classification.detail,
      value: classification.value,
      classification: {
        method: classification.method,
        ruleName: classification.ruleName,
        confidence: classification.confidence,
        matchedTerms: classification.matchedTerms,
      },
      matchedStudentId: student?._id,
      status,
      ingestedAt: Date.now(),
    })

    stats.inserted += 1
    if (needsReview) stats.needsReview += 1
    if (item.submittedAt > lastResponseAt) lastResponseAt = item.submittedAt

    if (!student) continue

    await ctx.db.insert('signals', {
      studentId: student._id,
      source: source.touchpoint,
      domain: classification.domain,
      title: classification.title,
      detail: classification.detail,
      value: classification.value,
      severity: classification.severity,
      occurredAt: item.submittedAt,
      dataSourceId: source._id,
    })
    stats.signals += 1

    if (classification.risk && classification.severity !== 'low') {
      const indicatorId = await upsertIndicator(ctx, student._id, classification.risk, classification.severity, classification.detail, item.submittedAt)
      await raiseIssue(ctx, {
        studentId: student._id,
        indicatorId,
        type: classification.risk,
        severity: classification.severity,
        summary: classification.detail,
        at: item.submittedAt,
      })
    }
  }

  await ctx.db.patch(source._id, {
    responseCount: source.responseCount + stats.inserted,
    signalCount: source.signalCount + stats.signals,
    lastResponseAt: lastResponseAt || undefined,
  })

  return stats
}

export const sourceSecret = internalQuery({
  args: { sourceId: v.id('dataSources') },
  handler: async (ctx, { sourceId }) => {
    const source = await ctx.db.get(sourceId)
    if (!source) return null
    return { provider: source.provider, webhookSecret: source.config.webhookSecret ?? null }
  },
})

export const startRun = internalMutation({
  args: { sourceId: v.id('dataSources'), trigger: v.string() },
  handler: async (ctx, { sourceId, trigger }) => {
    await ctx.db.patch(sourceId, { status: 'syncing' })
    return ctx.db.insert('ingestionRuns', {
      sourceId,
      trigger,
      status: 'running',
      startedAt: Date.now(),
      fetched: 0,
      inserted: 0,
      skipped: 0,
      signals: 0,
      needsReview: 0,
    })
  },
})

export const ingestBatch = internalMutation({
  args: { sourceId: v.id('dataSources'), responses: v.array(incomingResponse) },
  handler: async (ctx, { sourceId, responses }) => {
    const source = await ctx.db.get(sourceId)
    if (!source) throw new Error('Data source not found')
    return publishResponses(ctx, source, responses as IncomingResponse[])
  },
})

export const finishRun = internalMutation({
  args: {
    runId: v.id('ingestionRuns'),
    sourceId: v.id('dataSources'),
    status: v.string(),
    fetched: v.number(),
    inserted: v.number(),
    skipped: v.number(),
    signals: v.number(),
    needsReview: v.number(),
    error: v.optional(v.string()),
  },
  handler: async (ctx, { runId, sourceId, status, error, ...stats }) => {
    const now = Date.now()
    await ctx.db.patch(runId, { status, finishedAt: now, error, ...stats })
    await ctx.db.patch(sourceId, {
      status: status === 'error' ? 'error' : 'connected',
      lastSyncedAt: now,
      lastError: error,
    })
  },
})

export const ingestOne = internalMutation({
  args: { sourceId: v.id('dataSources'), trigger: v.string(), response: incomingResponse },
  handler: async (ctx, { sourceId, trigger, response }) => {
    const source = await ctx.db.get(sourceId)
    if (!source) throw new Error('Data source not found')
    const startedAt = Date.now()
    const stats = await publishResponses(ctx, source, [response as IncomingResponse])
    await ctx.db.insert('ingestionRuns', {
      sourceId,
      trigger,
      status: 'complete',
      startedAt,
      finishedAt: Date.now(),
      ...stats,
    })
    await ctx.db.patch(sourceId, { lastSyncedAt: Date.now(), status: 'connected' })
    return { inserted: stats.inserted, skipped: stats.skipped, signals: stats.signals }
  },
})
