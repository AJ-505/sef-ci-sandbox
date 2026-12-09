import { ConvexError, v } from 'convex/values'
import type { FunctionArgs } from 'convex/server'
import { internalQuery } from './_generated/server'
import type { ActionCtx, QueryCtx } from './_generated/server'
import { internal } from './_generated/api'
import { staffAction, staffMutation, staffQuery } from './access'
import type { Id } from './_generated/dataModel'
import { fetchForm, getAccessToken, listForms, listResponses } from './forms.client'
import type { FormsClientConfig, FormsOwnerConfig } from './forms.client'
import { buildDemoResponses, findTemplate } from './demoForms'
import type { DemoStudent } from './demoForms'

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

type Incoming = FunctionArgs<typeof internal.ingest.ingestBatch>['responses']

interface Tally {
  fetched: number
  inserted: number
  skipped: number
  signals: number
  needsReview: number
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

function secretFrom(secretRef: string) {
  const secret = process.env[secretRef]
  if (!secret) throw new ConvexError(`The environment variable ${secretRef} is not set on this deployment.`)
  return secret
}

function ownerClientConfig(config: SourceConfig, office: OfficeConnection | null): FormsOwnerConfig {
  const tenantId = config.tenantId ?? office?.tenantId ?? process.env.MS_FORMS_TENANT_ID
  const clientId = config.clientId ?? office?.clientId ?? process.env.MS_FORMS_CLIENT_ID
  const ownerId = config.ownerId ?? office?.ownerId ?? process.env.MS_FORMS_OWNER_ID
  if (!tenantId || !clientId || !ownerId) {
    throw new ConvexError('Microsoft Forms is not connected for the office yet.')
  }
  return {
    baseUrl: config.apiBaseUrl ?? office?.apiBaseUrl ?? DEFAULT_BASE_URL,
    tokenUrl: config.tokenUrl ?? office?.tokenUrl ?? `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
    tenantId,
    clientId,
    clientSecret: secretFrom(config.secretRef ?? office?.secretRef ?? DEFAULT_SECRET_REF),
    ownerType: config.ownerType ?? office?.ownerType ?? 'user',
    ownerId,
  }
}

function formClientConfig(config: SourceConfig, office: OfficeConnection | null): FormsClientConfig {
  if (!config.formId) throw new ConvexError('This source has no form chosen yet. Pick a Microsoft Form first.')
  return { ...ownerClientConfig(config, office), formId: config.formId }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

const NETWORK_ERROR = /^(Request to |fetch failed)|ENOTFOUND|ECONNREFUSED|ECONNRESET|timed out/i

function syncErrorText(message: string): string {
  return NETWORK_ERROR.test(message) ? `Could not reach Microsoft. ${message}` : message
}

async function runIngestion(
  ctx: ActionCtx,
  sourceId: Id<'dataSources'>,
  trigger: string,
  fetchResponses: () => Promise<Incoming>,
): Promise<Tally> {
  const runId = await ctx.runMutation(internal.ingest.startRun, { sourceId, trigger })
  await ctx.scheduler.runAfter(RUN_TIMEOUT_MS, internal.ingest.timeoutRun, { runId, sourceId })
  const tally: Tally = { fetched: 0, inserted: 0, skipped: 0, signals: 0, needsReview: 0 }
  try {
    const responses = await fetchResponses()
    for (let start = 0; start < responses.length; start += BATCH_SIZE) {
      const stats = await ctx.runMutation(internal.ingest.ingestBatch, { sourceId, responses: responses.slice(start, start + BATCH_SIZE) })
      tally.fetched += stats.fetched
      tally.inserted += stats.inserted
      tally.skipped += stats.skipped
      tally.signals += stats.signals
      tally.needsReview += stats.needsReview
    }
    await ctx.runMutation(internal.ingest.finishRun, { runId, sourceId, status: 'complete', ...tally })
    return tally
  } catch (error) {
    const message = syncErrorText(messageOf(error))
    await ctx.runMutation(internal.ingest.finishRun, { runId, sourceId, status: 'error', ...tally, error: message })
    throw new ConvexError(message)
  }
}

async function demoResponses(ctx: ActionCtx, templateKey: string, count: number, seed: number): Promise<Incoming> {
  const template = findTemplate(templateKey)
  if (!template) throw new ConvexError(`Unknown demo template: ${templateKey}`)
  const students: DemoStudent[] = await ctx.runQuery(internal.forms.sampleStudents, { limit: 200 })
  return buildDemoResponses(template, students, count, seed)
}

async function liveResponses(ctx: ActionCtx, config: SourceConfig, maxResponses: number): Promise<Incoming> {
  const office = await ctx.runQuery(internal.forms.officeConnectionInternal, {})
  const clientConfig = formClientConfig(config, office)
  const accessToken = await getAccessToken(clientConfig)
  const form = await fetchForm(clientConfig, accessToken)
  return listResponses(clientConfig, accessToken, form, { pageSize: 100, maxResponses })
}

export const officeConnectionInternal = internalQuery({
  args: {},
  handler: (ctx) => loadOffice(ctx),
})

export const officeConnection = staffQuery({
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

export const saveOfficeConnection = staffMutation({
  office: 'director',
  args: {
    tenantId: v.string(),
    clientId: v.string(),
    ownerType: v.union(v.literal('user'), v.literal('group')),
    ownerId: v.string(),
    ownerLabel: v.string(),
  },
  handler: async (ctx, args) => {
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
export const availableForms = staffAction({
  args: {},
  handler: async (ctx): Promise<AvailableFormsResult> => {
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
      const clientConfig = ownerClientConfig({}, office)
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

export const connectDemo = staffAction({
  office: 'director',
  args: { templateKey: v.string(), count: v.optional(v.number()), seed: v.optional(v.number()) },
  handler: async (ctx, { templateKey, count, seed }): Promise<Id<'dataSources'>> => {
    const template = findTemplate(templateKey)
    if (!template) throw new ConvexError(`Unknown demo template: ${templateKey}`)
    const created: { id: Id<'dataSources'> } = await ctx.runMutation(internal.dataSources.createForDemo, {
      name: template.name,
      provider: template.provider,
      description: template.description,
      touchpoint: template.touchpoint,
      defaultDomain: template.defaultDomain,
      config: { formId: `${DEMO_PREFIX}${template.key}`, formTitle: template.formTitle, formUrl: template.formUrl },
      fieldMapping: template.fieldMapping,
    })
    await runIngestion(ctx, created.id, 'connect', () => demoResponses(ctx, templateKey, count ?? 60, seed ?? 20261008))
    return created.id
  },
})

export const sync = staffAction({
  office: 'director',
  args: { sourceId: v.id('dataSources'), maxResponses: v.optional(v.number()) },
  handler: async (ctx, { sourceId, maxResponses }) => {
    const source = await ctx.runQuery(internal.dataSources.forSync, { sourceId })
    if (!source) throw new ConvexError('Data source not found.')
    const formId = source.config.formId
    if (formId?.startsWith(DEMO_PREFIX)) {
      const templateKey = formId.slice(DEMO_PREFIX.length)
      const tally = await runIngestion(ctx, sourceId, 'manual', () => demoResponses(ctx, templateKey, maxResponses ?? 20, Date.now() >>> 0))
      return { ...tally, mode: 'demo' }
    }
    const tally = await runIngestion(ctx, sourceId, 'manual', () => liveResponses(ctx, source.config, maxResponses ?? 1000))
    return { ...tally, mode: 'live' }
  },
})
