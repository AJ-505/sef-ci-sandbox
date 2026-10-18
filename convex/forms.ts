import { v } from 'convex/values'
import { action, internalQuery } from './_generated/server'
import { api, internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import { fetchForm, getAccessToken, listForms, listResponses } from './forms.client'
import type { FormsClientConfig } from './forms.client'
import { buildDemoResponses, findTemplate } from './demoForms'
import type { DemoStudent } from './demoForms'

const DEFAULT_BASE_URL = 'https://forms.cloud.microsoft'
const BATCH_SIZE = 50
const DEMO_PREFIX = 'demo:'

export const sampleStudents = internalQuery({
  args: { limit: v.number() },
  handler: async (ctx, { limit }) => {
    const students = await ctx.db.query('students').take(limit)
    return students.map((student) => ({ studentNumber: student.studentNumber, fullName: student.fullName, email: student.email }))
  },
})

function resolveClientConfig(source: {
  config: {
    tenantId?: string
    ownerType?: 'user' | 'group'
    ownerId?: string
    formId?: string
    apiBaseUrl?: string
    tokenUrl?: string
    clientId?: string
    secretRef?: string
  }
}): FormsClientConfig {
  const { config } = source
  if (!config.tenantId || !config.ownerId || !config.formId || !config.clientId) {
    throw new Error('Source is missing tenant, owner, form or client details')
  }
  const secretRef = config.secretRef ?? 'MS_FORMS_CLIENT_SECRET'
  const clientSecret = process.env[secretRef]
  if (!clientSecret) throw new Error(`Environment variable ${secretRef} is not set`)
  const tenantId = config.tenantId
  return {
    baseUrl: config.apiBaseUrl ?? DEFAULT_BASE_URL,
    tokenUrl: config.tokenUrl ?? `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    tenantId,
    clientId: config.clientId,
    clientSecret,
    ownerType: config.ownerType ?? 'user',
    ownerId: config.ownerId,
    formId: config.formId,
  }
}

export const connectDemo = action({
  args: { token: v.string(), templateKey: v.string(), count: v.optional(v.number()), seed: v.optional(v.number()) },
  handler: async (ctx, { token, templateKey, count, seed }): Promise<Id<'dataSources'>> => {
    const template = findTemplate(templateKey)
    if (!template) throw new Error(`Unknown demo template: ${templateKey}`)
    const total = count ?? 60
    const baseSeed = seed ?? 20261008

    const created: { id: Id<'dataSources'> } = await ctx.runMutation(api.dataSources.create, {
      token,
      name: template.name,
      provider: template.provider,
      description: template.description,
      touchpoint: template.touchpoint,
      defaultDomain: template.defaultDomain,
      config: { formId: `${DEMO_PREFIX}${template.key}`, formTitle: template.formTitle, formUrl: template.formUrl },
      fieldMapping: template.fieldMapping,
    })
    const sourceId = created.id

    const students: DemoStudent[] = await ctx.runQuery(internal.forms.sampleStudents, { limit: 200 })
    const responses = buildDemoResponses(template, students, total, baseSeed)
    const runId = await ctx.runMutation(internal.ingest.startRun, { sourceId, trigger: 'connect' })
    let fetched = 0
    let inserted = 0
    let skipped = 0
    let signals = 0
    let needsReview = 0
    for (let start = 0; start < responses.length; start += BATCH_SIZE) {
      const stats = await ctx.runMutation(internal.ingest.ingestBatch, {
        sourceId,
        responses: responses.slice(start, start + BATCH_SIZE),
      })
      fetched += stats.fetched
      inserted += stats.inserted
      skipped += stats.skipped
      signals += stats.signals
      needsReview += stats.needsReview
    }
    await ctx.runMutation(internal.ingest.finishRun, {
      runId,
      sourceId,
      status: 'complete',
      fetched,
      inserted,
      skipped,
      signals,
      needsReview,
    })
    return sourceId
  },
})

export const sync = action({
  args: { token: v.string(), sourceId: v.id('dataSources'), maxResponses: v.optional(v.number()) },
  handler: async (ctx, { token, sourceId, maxResponses }) => {
    await ctx.runMutation(internal.auth.requireOffice, { token, layer: 'director' })
    const source = await ctx.runQuery(api.dataSources.detail, { sourceId })
    if (!source) throw new Error('Data source not found')
    const runId = await ctx.runMutation(internal.ingest.startRun, { sourceId, trigger: 'manual' })

    try {
      if (source.source.config.formId?.startsWith(DEMO_PREFIX)) {
        const templateKey = source.source.config.formId.slice(DEMO_PREFIX.length)
        const template = findTemplate(templateKey)
        if (!template) throw new Error(`Unknown demo template: ${templateKey}`)
        const students: DemoStudent[] = await ctx.runQuery(internal.forms.sampleStudents, { limit: 200 })
        const responses = buildDemoResponses(template, students, maxResponses ?? 20, Date.now() >>> 0)
        let fetched = 0
        let inserted = 0
        let skipped = 0
        let signals = 0
        let needsReview = 0
        for (let start = 0; start < responses.length; start += BATCH_SIZE) {
          const stats = await ctx.runMutation(internal.ingest.ingestBatch, { sourceId, responses: responses.slice(start, start + BATCH_SIZE) })
          fetched += stats.fetched
          inserted += stats.inserted
          skipped += stats.skipped
          signals += stats.signals
          needsReview += stats.needsReview
        }
        await ctx.runMutation(internal.ingest.finishRun, { runId, sourceId, status: 'complete', fetched, inserted, skipped, signals, needsReview })
        return { fetched, inserted, skipped, signals, needsReview, mode: 'demo' }
      }

      const clientConfig = resolveClientConfig(source.source)
      const token = await getAccessToken(clientConfig)
      const form = await fetchForm(clientConfig, token)
      const responses = await listResponses(clientConfig, token, form, {
        pageSize: 100,
        maxResponses: maxResponses ?? 1000,
      })
      let fetched = 0
      let inserted = 0
      let skipped = 0
      let signals = 0
      let needsReview = 0
      for (let start = 0; start < responses.length; start += BATCH_SIZE) {
        const stats = await ctx.runMutation(internal.ingest.ingestBatch, {
          sourceId,
          responses: responses.slice(start, start + BATCH_SIZE),
        })
        fetched += stats.fetched
        inserted += stats.inserted
        skipped += stats.skipped
        signals += stats.signals
        needsReview += stats.needsReview
      }
      await ctx.runMutation(internal.ingest.finishRun, { runId, sourceId, status: 'complete', fetched, inserted, skipped, signals, needsReview })
      return { fetched, inserted, skipped, signals, needsReview, mode: 'live' }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      await ctx.runMutation(internal.ingest.finishRun, {
        runId,
        sourceId,
        status: 'error',
        fetched: 0,
        inserted: 0,
        skipped: 0,
        signals: 0,
        needsReview: 0,
        error: message,
      })
      throw error
    }
  },
})

export const discoverForms = action({
  args: { token: v.string(), sourceId: v.id('dataSources') },
  handler: async (ctx, { token, sourceId }) => {
    await ctx.runMutation(internal.auth.requireOffice, { token, layer: 'director' })
    const source = await ctx.runQuery(api.dataSources.detail, { sourceId })
    if (!source) throw new Error('Data source not found')
    const clientConfig = resolveClientConfig(source.source)
    const accessToken = await getAccessToken(clientConfig)
    const { formId: _formId, ...ownerConfig } = clientConfig
    return listForms(ownerConfig, accessToken)
  },
})
