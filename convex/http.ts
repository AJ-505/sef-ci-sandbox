import { httpRouter } from 'convex/server'
import { httpAction } from './_generated/server'
import { internal } from './_generated/api'
import type { Id } from './_generated/dataModel'

const http = httpRouter()

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type, x-webhook-secret',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...CORS } })
}

function toAnswerList(value: unknown): Array<{ question: string; answer: string }> {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => {
      if (typeof entry !== 'object' || entry === null) return []
      const record = entry as Record<string, unknown>
      const question = typeof record.question === 'string' ? record.question : ''
      const answer = record.answer === undefined || record.answer === null ? '' : String(record.answer)
      if (!question) return []
      return [{ question, answer }]
    })
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).map(([question, answer]) => ({
      question,
      answer: answer === null || answer === undefined ? '' : String(answer),
    }))
  }
  return []
}

function parseDate(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

http.route({
  path: '/health',
  method: 'GET',
  handler: httpAction(async () => json({ ok: true, channel: 'ms-forms-ingest' })),
})

http.route({
  path: '/ingest/ms-forms',
  method: 'OPTIONS',
  handler: httpAction(async () => new Response(null, { status: 204, headers: CORS })),
})

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index)
  }
  return diff === 0
}

http.route({
  path: '/ingest/ms-forms',
  method: 'POST',
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url)
    const sourceId = url.searchParams.get('source')
    if (!sourceId) return json({ error: 'Missing source parameter' }, 400)
    if (url.searchParams.has('key')) {
      return json(
        { error: 'Send the secret in the x-webhook-secret header, not the URL. A URL is written to logs and pasted into chat.' },
        400,
      )
    }
    const key = request.headers.get('x-webhook-secret') ?? ''

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return json({ error: 'Body must be valid JSON' }, 400)
    }
    if (typeof body !== 'object' || body === null) return json({ error: 'Body must be a JSON object' }, 400)
    const record = body as Record<string, unknown>

    const answers = toAnswerList(record.answers ?? record.responses ?? record.fields)
    if (answers.length === 0) return json({ error: 'No answers found in payload' }, 400)

    const submittedAt = parseDate(record.submittedAt ?? record.submittedDate ?? record.submitDate ?? record.createdDateTime) ?? Date.now()
    const externalId =
      (typeof record.externalId === 'string' && record.externalId) ||
      (typeof record.responseId === 'string' && record.responseId) ||
      (typeof record.id === 'string' && record.id) ||
      `wh-${submittedAt}-${Math.random().toString(36).slice(2, 8)}`
    const responderEmail = typeof record.responderEmail === 'string' ? record.responderEmail : typeof record.email === 'string' ? record.email : undefined
    const responderName = typeof record.responderName === 'string' ? record.responderName : typeof record.name === 'string' ? record.name : undefined

    // A source id that is malformed, or that belongs to another table, fails
    // the validator rather than coming back empty. Either way the caller asked
    // about a source that does not exist, so that is a 404, not a fault.
    let secretInfo: { webhookSecret: string | null } | null = null
    try {
      secretInfo = await ctx.runQuery(internal.ingest.sourceSecret, { sourceId: sourceId as Id<'dataSources'> })
    } catch {
      return json({ error: 'Data source not found' }, 404)
    }
    if (!secretInfo) return json({ error: 'Data source not found' }, 404)
    if (secretInfo.webhookSecret) {
      if (!key) return json({ error: 'Missing x-webhook-secret header' }, 401)
      if (!timingSafeEqual(secretInfo.webhookSecret, key)) return json({ error: 'Invalid webhook secret' }, 401)
    }

    try {
      const result = await ctx.runMutation(internal.ingest.ingestOne, {
        sourceId: sourceId as Id<'dataSources'>,
        trigger: 'webhook',
        response: { externalId, submittedAt, answers, responderEmail, responderName, raw: record },
      })
      return json({ ok: true, ...result })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const status = message.includes('not found') ? 404 : message.toLowerCase().includes('secret') || message.includes('unauthorized') ? 401 : 500
      return json({ error: message }, status)
    }
  }),
})

export default http
