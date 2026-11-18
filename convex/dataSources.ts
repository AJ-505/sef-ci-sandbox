import { v } from 'convex/values'
import { ConvexError } from 'convex/values'
import { mutation, query } from './_generated/server'
import type { MutationCtx, QueryCtx } from './_generated/server'
import type { Doc, Id } from './_generated/dataModel'
import { requireOutranks } from './auth'
import { classify, resolveIdentity } from './classification'
import type { FieldMapping } from './classification'
import { upsertIndicator } from './indicators'
import { raiseIssue } from './issues'
import { applySourceEvent } from './sourceState'
import { canMoveResponse } from './states'
import { mappedField, signalDomain, sourceProvider, touchpointKey } from './constants'

const sourceConfig = v.object({
  tenantId: v.optional(v.string()),
  ownerType: v.optional(v.union(v.literal('user'), v.literal('group'))),
  ownerId: v.optional(v.string()),
  formId: v.optional(v.string()),
  formTitle: v.optional(v.string()),
  formUrl: v.optional(v.string()),
  apiBaseUrl: v.optional(v.string()),
  tokenUrl: v.optional(v.string()),
  clientId: v.optional(v.string()),
  secretRef: v.optional(v.string()),
  webhookSecret: v.optional(v.string()),
})

const fieldMappingValidator = v.array(v.object({ question: v.string(), field: mappedField }))

function randomToken(prefix: string): string {
  const random = () => Math.random().toString(36).slice(2, 10)
  return `${prefix}_${random()}${random()}`
}

interface Aggregates {
  responses: number
  domain: Record<string, number>
  severity: { low: number; medium: number; high: number; critical: number }
  needsReview: number
  unmatched: number
  negative: number
  lastResponseAt: number
}

async function aggregates(ctx: QueryCtx | MutationCtx, sourceId: Id<'dataSources'>): Promise<Aggregates> {
  const rows = await ctx.db
    .query('sourceResponses')
    .withIndex('by_source', (q) => q.eq('sourceId', sourceId))
    .collect()
  const domain: Record<string, number> = {}
  const severity = { low: 0, medium: 0, high: 0, critical: 0 }
  let needsReview = 0
  let unmatched = 0
  let negative = 0
  let lastResponseAt = 0
  for (const row of rows) {
    domain[row.domain] = (domain[row.domain] ?? 0) + 1
    severity[row.severity] += 1
    if (row.status === 'needs_review') needsReview += 1
    if (!row.matchedStudentId) unmatched += 1
    if (row.severity === 'high' || row.severity === 'critical') negative += 1
    if (row.submittedAt > lastResponseAt) lastResponseAt = row.submittedAt
  }
  return { responses: rows.length, domain, severity, needsReview, unmatched, negative, lastResponseAt }
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const sources = await ctx.db.query('dataSources').withIndex('by_created_at').order('desc').collect()
    const withCounts = await Promise.all(
      sources.map(async (source) => ({ source, stats: await aggregates(ctx, source._id) })),
    )
    return withCounts
  },
})

export const summary = query({
  args: {},
  handler: async (ctx) => {
    const sources = await ctx.db.query('dataSources').collect()
    const responses = await ctx.db.query('sourceResponses').collect()
    const classified = responses.filter((row) => row.status === 'classified').length
    const needsReview = responses.filter((row) => row.status === 'needs_review').length
    const signals = responses.filter((row) => row.matchedStudentId).length
    const providers = new Set(sources.map((source) => source.provider))
    return {
      sources: sources.length,
      activeSources: sources.filter((source) => source.status === 'connected').length,
      responses: responses.length,
      classified,
      needsReview,
      signals,
      providers: providers.size,
      classifiedRate: responses.length === 0 ? 0 : classified / responses.length,
    }
  },
})

export const detail = query({
  args: { sourceId: v.id('dataSources') },
  handler: async (ctx, { sourceId }) => {
    const source = await ctx.db.get(sourceId)
    if (!source) return null
    const stats = await aggregates(ctx, sourceId)
    const recent = await ctx.db
      .query('sourceResponses')
      .withIndex('by_source_submitted', (q) => q.eq('sourceId', sourceId))
      .order('desc')
      .take(60)
    const studentIds = [...new Set(recent.map((row) => row.matchedStudentId).filter((id): id is Id<'students'> => Boolean(id)))]
    const students = await Promise.all(studentIds.map((id) => ctx.db.get(id)))
    const nameById = new Map<Id<'students'>, string>()
    for (const student of students) if (student) nameById.set(student._id, student.fullName)

    const runs = await ctx.db
      .query('ingestionRuns')
      .withIndex('by_source', (q) => q.eq('sourceId', sourceId))
      .order('desc')
      .take(8)

    return {
      source,
      stats,
      runs,
      recent: recent.map((row) => ({
        _id: row._id,
        externalId: row.externalId,
        submittedAt: row.submittedAt,
        responderName: row.responderName ?? null,
        responderEmail: row.responderEmail ?? null,
        studentNumber: row.studentNumber ?? null,
        matchedStudentId: row.matchedStudentId ?? null,
        matchedStudentName: row.matchedStudentId ? (nameById.get(row.matchedStudentId) ?? 'Unknown') : null,
        domain: row.domain,
        severity: row.severity,
        risk: row.risk ?? null,
        title: row.title,
        detail: row.detail,
        value: row.value ?? null,
        status: row.status,
        linkedAt: row.linkedAt ?? null,
        method: row.classification.method,
        ruleName: row.classification.ruleName ?? null,
        matchedTerms: row.classification.matchedTerms,
        answers: row.answers,
      })),
    }
  },
})

export const responses = query({
  args: { sourceId: v.id('dataSources'), status: v.optional(v.union(v.literal('classified'), v.literal('needs_review'), v.literal('ignored'))), limit: v.optional(v.number()) },
  handler: async (ctx, { sourceId, status, limit }) => {
    let rows = await ctx.db
      .query('sourceResponses')
      .withIndex('by_source_submitted', (q) => q.eq('sourceId', sourceId))
      .order('desc')
      .take(limit ?? 100)
    if (status) rows = rows.filter((row) => row.status === status)
    return rows
  },
})

export const rules = query({
  args: {},
  handler: async (ctx) => {
    const stored = await ctx.db.query('classificationRules').withIndex('by_priority').order('desc').collect()
    return stored
  },
})

export const studentName = query({
  args: { studentId: v.id('students') },
  handler: async (ctx, { studentId }) => {
    const student = await ctx.db.get(studentId)
    return student ? { fullName: student.fullName, studentNumber: student.studentNumber, school: student.school } : null
  },
})

export const create = mutation({
  args: {
    token: v.string(),
    name: v.string(),
    provider: sourceProvider,
    description: v.string(),
    touchpoint: touchpointKey,
    defaultDomain: signalDomain,
    config: sourceConfig,
    fieldMapping: fieldMappingValidator,
  },
  handler: async (ctx, args) => {
    await requireOutranks(ctx, args.token, 'director')
    const config = { ...args.config }
    if (args.provider === 'power_automate' && !config.webhookSecret) {
      config.webhookSecret = randomToken('wh')
    }
    const id = await ctx.db.insert('dataSources', {
      name: args.name,
      provider: args.provider,
      description: args.description,
      touchpoint: args.touchpoint,
      defaultDomain: args.defaultDomain,
      status: 'connected',
      config,
      fieldMapping: args.fieldMapping,
      responseCount: 0,
      signalCount: 0,
      createdAt: Date.now(),
    })
    return { id, webhookSecret: config.webhookSecret ?? null }
  },
})

export const studentSearch = query({
  args: { search: v.string() },
  handler: async (ctx, { search }) => {
    const needle = search.trim().toLowerCase()
    if (needle.length < 2) return []
    const exact = await ctx.db.query('students').withIndex('by_student_number', (q) => q.eq('studentNumber', search.trim())).first()
    const candidates = await ctx.db.query('students').take(400)
    const matches = candidates.filter(
      (student) =>
        student.fullName.toLowerCase().includes(needle) ||
        student.studentNumber.toLowerCase().includes(needle) ||
        student.email.toLowerCase().includes(needle),
    )
    const seen = new Set<string>()
    const results = [exact, ...matches].filter((student): student is Doc<'students'> => Boolean(student))
    return results
      .filter((student) => {
        if (seen.has(student._id)) return false
        seen.add(student._id)
        return true
      })
      .slice(0, 6)
      .map((student) => ({ _id: student._id, fullName: student.fullName, studentNumber: student.studentNumber, school: student.school }))
  },
})

export const update = mutation({
  args: {
    token: v.string(),
    sourceId: v.id('dataSources'),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    touchpoint: v.optional(touchpointKey),
    defaultDomain: v.optional(signalDomain),
    config: v.optional(sourceConfig),
    fieldMapping: v.optional(fieldMappingValidator),
  },
  handler: async (ctx, { token, sourceId, ...patch }) => {
    await requireOutranks(ctx, token, 'director')
    const source = await ctx.db.get(sourceId)
    if (!source) throw new Error('Data source not found')
    await ctx.db.patch(sourceId, patch)
  },
})

/**
 * Pausing is a decision a person makes, so it is a decision of its own. The
 * status of a source cannot be written from the edit screen, and a sync or
 * a webhook can never undo a pause.
 */
export const pauseSource = mutation({
  args: { token: v.string(), sourceId: v.id('dataSources') },
  returns: v.null(),
  handler: async (ctx, { token, sourceId }) => {
    await requireOutranks(ctx, token, 'director')
    const source = await ctx.db.get(sourceId)
    if (!source) throw new ConvexError('Data source not found.')
    if (source.status === 'paused') return null
    await applySourceEvent(ctx, sourceId, 'paused')
    return null
  },
})

export const resumeSource = mutation({
  args: { token: v.string(), sourceId: v.id('dataSources') },
  returns: v.null(),
  handler: async (ctx, { token, sourceId }) => {
    await requireOutranks(ctx, token, 'director')
    const source = await ctx.db.get(sourceId)
    if (!source) throw new ConvexError('Data source not found.')
    if (source.status !== 'paused') throw new ConvexError('This source is not paused.')
    await applySourceEvent(ctx, sourceId, 'resumed', { lastError: undefined })
    return null
  },
})

export const remove = mutation({
  args: { token: v.string(), sourceId: v.id('dataSources') },
  handler: async (ctx, { token, sourceId }) => {
    await requireOutranks(ctx, token, 'director')
    const responses = await ctx.db.query('sourceResponses').withIndex('by_source', (q) => q.eq('sourceId', sourceId)).collect()
    for (const row of responses) await ctx.db.delete(row._id)
    const runs = await ctx.db.query('ingestionRuns').withIndex('by_source', (q) => q.eq('sourceId', sourceId)).collect()
    for (const run of runs) await ctx.db.delete(run._id)
    await ctx.db.delete(sourceId)
  },
})

/**
 * A person places a response on a student. The response is marked as placed
 * so that it can never be placed twice, and a serious answer raises the same
 * concern that automatic intake raises, so the Director's office hears about
 * it either way.
 */
export const linkResponse = mutation({
  args: { token: v.string(), responseId: v.id('sourceResponses'), studentId: v.id('students') },
  handler: async (ctx, { token, responseId, studentId }) => {
    const actor = await requireOutranks(ctx, token, 'director')
    const response = await ctx.db.get(responseId)
    if (!response) throw new ConvexError('Response not found.')
    if (response.linkedAt) throw new ConvexError('This response is already linked to a student.')
    if (!canMoveResponse(response.status, 'classified')) {
      throw new ConvexError('This response already has a student. Reclassify it first.')
    }
    const student = await ctx.db.get(studentId)
    if (!student) throw new ConvexError('Student not found.')
    const source = await ctx.db.get(response.sourceId)
    if (!source) throw new ConvexError('Data source not found.')

    await ctx.db.patch(responseId, {
      matchedStudentId: studentId,
      status: 'classified',
      studentNumber: student.studentNumber,
      linkedAt: Date.now(),
      linkedByStaffId: actor._id,
    })
    await ctx.db.insert('signals', {
      studentId,
      source: source.touchpoint,
      domain: response.domain,
      title: response.title,
      detail: response.detail,
      value: response.value,
      severity: response.severity,
      occurredAt: response.submittedAt,
      dataSourceId: source._id,
    })
    await ctx.db.patch(source._id, { signalCount: source.signalCount + 1 })

    if (response.risk && response.severity !== 'low') {
      const indicatorId = await upsertIndicator(
        ctx,
        studentId,
        response.risk,
        response.severity,
        response.detail,
        response.submittedAt,
      )
      await raiseIssue(ctx, {
        studentId,
        indicatorId,
        type: response.risk,
        severity: response.severity,
        summary: response.detail,
        at: response.submittedAt,
        source: source.name,
      })
    }

    return { responseId, studentId }
  },
})

export const ignoreResponse = mutation({
  args: { token: v.string(), responseId: v.id('sourceResponses') },
  handler: async (ctx, { token, responseId }) => {
    await requireOutranks(ctx, token, 'director')
    const response = await ctx.db.get(responseId)
    if (!response) throw new ConvexError('Response not found.')
    if (response.linkedAt) throw new ConvexError('This response is linked to a student. It cannot be ignored.')
    if (!canMoveResponse(response.status, 'ignored')) {
      throw new ConvexError('This response has already been dealt with.')
    }
    await ctx.db.patch(responseId, { status: 'ignored' })
  },
})

export const reprocess = mutation({
  args: { token: v.string(), sourceId: v.id('dataSources') },
  handler: async (ctx, { token, sourceId }) => {
    await requireOutranks(ctx, token, 'director')
    const source = await ctx.db.get(sourceId)
    if (!source) throw new Error('Data source not found')
    const rows = await ctx.db.query('sourceResponses').withIndex('by_source', (q) => q.eq('sourceId', sourceId)).collect()
    const mapping = source.fieldMapping as FieldMapping[]
    let updated = 0
    for (const row of rows) {
      const identity = resolveIdentity(row.answers, mapping)
      const classification = classify(row.answers, mapping, { sourceName: source.name, defaultDomain: source.defaultDomain })
      const needsReview = !row.matchedStudentId || (classification.confidence < 0.5 && classification.severity !== 'low')
      const wanted = row.linkedAt ? 'classified' : needsReview ? 'needs_review' : 'classified'
      const status = canMoveResponse(row.status, wanted) ? wanted : row.status
      await ctx.db.patch(row._id, {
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
        studentNumber: row.studentNumber ?? identity.studentNumber,
        status,
      })
      updated += 1
    }
    return { updated }
  },
})
