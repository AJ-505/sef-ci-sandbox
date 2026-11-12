import { v } from 'convex/values'
import { action, internalQuery, mutation, query } from './_generated/server'
import type { QueryCtx } from './_generated/server'
import { api, internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import { fetchForm, getAccessToken, listForms, listResponses } from './forms.client'
import type { FormsClientConfig, FormsOwnerConfig } from './forms.client'
import { buildDemoResponses, findTemplate } from './demoForms'
import type { DemoStudent } from './demoForms'
import { requireOutranks } from './auth'

const DEFAULT_BASE_URL = 'https://forms.cloud.microsoft'
const BATCH_SIZE = 50
const DEMO_PREFIX = 'demo:'
const OFFICE_KEY = 'microsoft_forms'
const DEFAULT_SECRET_REF = 'MS_FORMS_CLIENT_SECRET'
const DEFAULT_OWNER_LABEL = 'Microsoft Forms account'
const RUN_TIMEOUT_MS = 11 * 60 * 1000

interface OfficeConnection {
  tenantId: string
  clientId: string
  ownerType: 'user' | 'group'
  ownerId: string
  ownerLabel: string
  secretRef: string
  apiBaseUrl?: string
  tokenUrl?: string
}

interface SourceConfig {
  tenantId?: string
  ownerType?: 'user' | 'group'
  ownerId?: string
  formId?: string
  apiBaseUrl?: string
  tokenUrl?: string
  clientId?: string
  secretRef?: string
}

type AvailableFormsResult =
  | { ok: true; ownerLabel: string; forms: Array<{ id: string; title: string; rowCount: number }> }
  | { ok: false; message: string; detail: string }

async function loadOffice(ctx: QueryCtx): Promise<OfficeConnection | null> {
  const row = await ctx.db
    .query('formsConnections')
    .withIndex('by_key', (q) => q.eq('key', OFFICE_KEY))
    .unique()
  if (!row) return null
  return {
    tenantId: row.tenantId,
    clientId: row.clientId,
    ownerType: row.ownerType,
    ownerId: row.ownerId,
    ownerLabel: row.ownerLabel,
    secretRef: row.secretRef,
    apiBaseUrl: row.apiBaseUrl,
    tokenUrl: row.tokenUrl,
  }
}

function ownerClientConfig(office: OfficeConnection): FormsOwnerConfig {
  const clientSecret = process.env[office.secretRef]
  if (!clientSecret) {
    throw new Error(`The environment variable ${office.secretRef} is not set on this deployment.`)
  }
  return {
    baseUrl: office.apiBaseUrl ?? DEFAULT_BASE_URL,
    tokenUrl: office.tokenUrl ?? `https://login.microsoftonline.com/${office.tenantId}/oauth2/v2.0/token`,
    tenantId: office.tenantId,
    clientId: office.clientId,
    clientSecret,
    ownerType: office.ownerType,
    ownerId: office.ownerId,
  }
}

/**
 * A source may carry its own connection details, from before the office
 * connection existed. Those win. Anything it leaves out comes from the one
 * office connection, so a staff member connecting a form only picks the form.
 */
function resolveClientConfig(config: SourceConfig, office: OfficeConnection | null): FormsClientConfig {
  const formId = config.formId
  if (!formId) throw new Error('This source has no form chosen yet. Pick a Microsoft Form first.')

  const tenantId = config.tenantId ?? office?.tenantId ?? process.env.MS_FORMS_TENANT_ID
  const clientId = config.clientId ?? office?.clientId ?? process.env.MS_FORMS_CLIENT_ID
  const ownerId = config.ownerId ?? office?.ownerId ?? process.env.MS_FORMS_OWNER_ID
  if (!tenantId || !clientId || !ownerId) {
    throw new Error('Microsoft Forms is not connected for the office yet.')
  }

  const secretRef = config.secretRef ?? office?.secretRef ?? DEFAULT_SECRET_REF
  const clientSecret = process.env[secretRef]
  if (!clientSecret) throw new Error(`The environment variable ${secretRef} is not set on this deployment.`)

  return {
    baseUrl: config.apiBaseUrl ?? office?.apiBaseUrl ?? DEFAULT_BASE_URL,
    tokenUrl: config.tokenUrl ?? office?.tokenUrl ?? `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    tenantId,
    clientId,
    clientSecret,
    ownerType: config.ownerType ?? office?.ownerType ?? 'user',
    ownerId,
    formId,
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

const NETWORK_ERROR = /^(Request to |fetch failed)|ENOTFOUND|ECONNREFUSED|ECONNRESET|timed out/i

function syncErrorText(message: string): string {
  return NETWORK_ERROR.test(message) ? `Could not reach Microsoft. ${message}` : message
}

export const officeConnectionInternal = internalQuery({
  args: {},
  handler: (ctx) => loadOffice(ctx),
})

export const officeConnection = query({
  args: {},
  handler: async (ctx) => {
    const office = await loadOffice(ctx)
    const secretRef = office?.secretRef ?? DEFAULT_SECRET_REF
    const secretPresent = Boolean(process.env[secretRef])
    if (!office) return { configured: false as const, secretRef, secretPresent }
    return {
      configured: true as const,
      tenantId: office.tenantId,
      clientId: office.clientId,
      ownerType: office.ownerType,
      ownerId: office.ownerId,
      ownerLabel: office.ownerLabel,
      secretRef,
      secretPresent,
    }
  },
})

export const saveOfficeConnection = mutation({
  args: {
    token: v.string(),
    tenantId: v.string(),
    clientId: v.string(),
    ownerType: v.union(v.literal('user'), v.literal('group')),
    ownerId: v.string(),
    ownerLabel: v.string(),
  },
  handler: async (ctx, args) => {
    await requireOutranks(ctx, args.token, 'director')
    const values = {
      key: OFFICE_KEY,
      tenantId: args.tenantId.trim(),
      clientId: args.clientId.trim(),
      ownerType: args.ownerType,
      ownerId: args.ownerId.trim(),
      ownerLabel: args.ownerLabel.trim() || DEFAULT_OWNER_LABEL,
      secretRef: DEFAULT_SECRET_REF,
      updatedAt: Date.now(),
    }
    const existing = await ctx.db
      .query('formsConnections')
      .withIndex('by_key', (q) => q.eq('key', OFFICE_KEY))
      .unique()
    if (existing) {
      await ctx.db.patch(existing._id, values)
      return { id: existing._id }
    }
    return { id: await ctx.db.insert('formsConnections', values) }
  },
})

/**
 * The forms the office connection can see. This is what a staff member picks
 * from, so nobody types an internal id.
 */
export const availableForms = action({
  args: { token: v.string() },
  handler: async (ctx, { token }): Promise<AvailableFormsResult> => {
    await ctx.runMutation(internal.auth.requireOffice, { token, layer: 'officer' })
    const office: OfficeConnection | null = await ctx.runQuery(internal.forms.officeConnectionInternal, {})
    if (!office) {
      return { ok: false, message: 'Microsoft Forms is not connected for the office yet.', detail: '' }
    }
    if (!process.env[office.secretRef]) {
      return {
        ok: false,
        message: `The client secret is not set. Set ${office.secretRef} on the deployment, then refresh.`,
        detail: '',
      }
    }
    try {
      const clientConfig = ownerClientConfig(office)
      const accessToken = await getAccessToken(clientConfig)
      const forms = await listForms(clientConfig, accessToken)
      return { ok: true as const, ownerLabel: office.ownerLabel, forms }
    } catch (error) {
      return { ok: false, message: 'Could not read the forms from Microsoft.', detail: messageOf(error) }
    }
  },
})

export const sampleStudents = internalQuery({
  args: { limit: v.number() },
  handler: async (ctx, { limit }) => {
    const students = await ctx.db.query('students').take(limit)
    return students.map((student) => ({ studentNumber: student.studentNumber, fullName: student.fullName, email: student.email }))
  },
})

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
    await ctx.scheduler.runAfter(RUN_TIMEOUT_MS, internal.ingest.timeoutRun, { runId, sourceId })
    let fetched = 0
    let inserted = 0
    let skipped = 0
    let signals = 0
    let needsReview = 0
    try {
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
    } catch (error) {
      const message = syncErrorText(messageOf(error))
      await ctx.runMutation(internal.ingest.finishRun, {
        runId,
        sourceId,
        status: 'error',
        fetched,
        inserted,
        skipped,
        signals,
        needsReview,
        error: message,
      })
      throw new Error(message)
    }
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
    await ctx.scheduler.runAfter(RUN_TIMEOUT_MS, internal.ingest.timeoutRun, { runId, sourceId })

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

      const office = await ctx.runQuery(internal.forms.officeConnectionInternal, {})
      const clientConfig = resolveClientConfig(source.source.config, office)
      const accessToken = await getAccessToken(clientConfig)
      const form = await fetchForm(clientConfig, accessToken)
      const responses = await listResponses(clientConfig, accessToken, form, {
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
      const message = syncErrorText(messageOf(error))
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
      throw new Error(message)
    }
  },
})

