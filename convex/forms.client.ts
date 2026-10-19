export interface FormsClientConfig {
  baseUrl: string
  tokenUrl: string
  tenantId: string
  clientId: string
  clientSecret: string
  ownerType: 'user' | 'group'
  ownerId: string
  formId: string
}

export interface FormsOwnerConfig extends Omit<FormsClientConfig, 'formId'> {}
export type FormsAuthConfig = Pick<FormsClientConfig, 'tokenUrl' | 'clientId' | 'clientSecret'>

export interface FormsQuestion {
  id: string
  title: string
}

export interface FormsForm {
  id: string
  title: string
  rowCount: number
  questions: FormsQuestion[]
}

export interface NormalizedResponse {
  externalId: string
  submittedAt: number
  answers: Array<{ question: string; answer: string }>
  responderEmail?: string
  responderName?: string
}

const DEFAULT_SCOPE = 'https://forms.cloud.microsoft/.default'
const DEFAULT_PAGE_SIZE = 100

type FetchFn = typeof fetch

function ownerSegment(ownerType: 'user' | 'group'): string {
  return ownerType === 'group' ? 'groups' : 'users'
}

export async function getAccessToken(config: FormsAuthConfig, fetchImpl: FetchFn = fetch): Promise<string> {
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: 'client_credentials',
    scope: DEFAULT_SCOPE,
  })
  const response = await fetchImpl(config.tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!response.ok) throw new Error(`Forms token request failed with ${response.status}`)
  const payload = (await response.json()) as { access_token?: string }
  if (!payload.access_token) throw new Error('Forms token response had no access_token')
  return payload.access_token
}

function authHeaders(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}`, accept: 'application/json' }
}

function toStringArray(value: unknown): string[] {
  if (value === null || value === undefined) return []
  if (Array.isArray(value)) return value.flatMap((entry) => toStringArray(entry))
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    if ('value' in record) return toStringArray(record.value)
    if ('answer' in record) return toStringArray(record.answer)
    if ('text' in record) return toStringArray(record.text)
    return []
  }
  return [String(value)]
}

export function parseAnswers(raw: unknown, questionMap: Map<string, string>): Array<{ question: string; answer: string }> {
  let entries: unknown = raw
  if (typeof raw === 'string') {
    try {
      entries = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(entries)) return []
  return entries.flatMap((entry) => {
    if (typeof entry !== 'object' || entry === null) return []
    const record = entry as Record<string, unknown>
    const questionId = typeof record.questionId === 'string' ? record.questionId : ''
    const values = toStringArray(record.answer ?? record.answers ?? record.value)
    const answer = values.join(', ').trim()
    if (answer.length === 0) return []
    return [{ question: questionMap.get(questionId) ?? questionId ?? 'Question', answer }]
  })
}

export async function fetchForm(
  config: FormsClientConfig,
  token: string,
  fetchImpl: FetchFn = fetch,
): Promise<FormsForm> {
  const owner = ownerSegment(config.ownerType)
  const base = config.baseUrl.replace(/\/$/, '')
  const url = `${base}/formapi/api/${config.tenantId}/${owner}/${config.ownerId}/light/forms('${config.formId}')?$select=id,title,rowCount,questions&$expand=questions`
  const response = await fetchImpl(url, { headers: authHeaders(token) })
  if (!response.ok) throw new Error(`Forms form lookup failed with ${response.status}`)
  const payload = (await response.json()) as Record<string, unknown>

  const rawQuestions = Array.isArray(payload.questions) ? payload.questions : []
  const questions: FormsQuestion[] = rawQuestions.flatMap((entry) => {
    if (typeof entry !== 'object' || entry === null) return []
    const record = entry as Record<string, unknown>
    const id = typeof record.id === 'string' ? record.id : ''
    const title = typeof record.title === 'string' ? record.title : ''
    if (!id) return []
    return [{ id, title }]
  })

  return {
    id: config.formId,
    title: typeof payload.title === 'string' ? payload.title : 'Microsoft Form',
    rowCount: typeof payload.rowCount === 'number' ? payload.rowCount : 0,
    questions,
  }
}

export async function fetchResponsePage(
  config: FormsClientConfig,
  token: string,
  skip: number,
  pageSize: number = DEFAULT_PAGE_SIZE,
  fetchImpl: FetchFn = fetch,
): Promise<unknown[]> {
  const owner = ownerSegment(config.ownerType)
  const base = config.baseUrl.replace(/\/$/, '')
  const url = `${base}/formapi/api/${config.tenantId}/${owner}/${config.ownerId}/light/forms('${config.formId}')/responses?$expand=comments&$top=${pageSize}&$skip=${skip}`
  const response = await fetchImpl(url, { headers: authHeaders(token) })
  if (!response.ok) throw new Error(`Forms responses failed with ${response.status}`)
  const payload = (await response.json()) as { value?: unknown[] }
  return Array.isArray(payload.value) ? payload.value : []
}

export function normalizeResponse(raw: unknown, questionMap: Map<string, string>): NormalizedResponse | null {
  if (typeof raw !== 'object' || raw === null) return null
  const record = raw as Record<string, unknown>
  const externalId = String(record.id ?? record.responseId ?? '')
  if (!externalId) return null

  const rawDate = record.submitDate ?? record.submittedDateTime ?? record.createdDateTime ?? record.creationDate
  const parsedDate = typeof rawDate === 'string' ? Date.parse(rawDate) : Number.NaN
  const submittedAt = Number.isFinite(parsedDate) ? parsedDate : Date.now()

  const responder = typeof record.responder === 'string' ? record.responder : undefined
  const responderEmail =
    typeof record.responderEmail === 'string' ? record.responderEmail : responder && /@/.test(responder) ? responder : undefined
  const responderName = typeof record.responderName === 'string' ? record.responderName : undefined

  return {
    externalId,
    submittedAt,
    answers: parseAnswers(record.answers, questionMap),
    responderEmail,
    responderName,
  }
}

export async function listResponses(
  config: FormsClientConfig,
  token: string,
  form: FormsForm,
  options: { pageSize?: number; maxResponses?: number; onPage?: (fetched: number, total: number) => void } = {},
  fetchImpl: FetchFn = fetch,
): Promise<NormalizedResponse[]> {
  const pageSize = options.pageSize ?? DEFAULT_PAGE_SIZE
  const questionMap = new Map(form.questions.map((question) => [question.id, question.title]))
  const results: NormalizedResponse[] = []
  const cap = options.maxResponses ?? Number.POSITIVE_INFINITY

  for (let skip = 0; skip < form.rowCount && results.length < cap; skip += pageSize) {
    const page = await fetchResponsePage(config, token, skip, pageSize, fetchImpl)
    if (page.length === 0) break
    for (const item of page) {
      const normalized = normalizeResponse(item, questionMap)
      if (normalized) results.push(normalized)
      if (results.length >= cap) break
    }
    options.onPage?.(results.length, form.rowCount)
  }
  return results
}

export async function listForms(
  config: FormsOwnerConfig,
  token: string,
  fetchImpl: FetchFn = fetch,
): Promise<Array<{ id: string; title: string; rowCount: number }>> {
  const owner = ownerSegment(config.ownerType)
  const base = config.baseUrl.replace(/\/$/, '')
  const url = `${base}/formapi/api/${config.tenantId}/${owner}/${config.ownerId}/light/forms?$select=id,title,rowCount`
  const response = await fetchImpl(url, { headers: authHeaders(token) })
  if (!response.ok) throw new Error(`Forms list failed with ${response.status}`)
  const payload = (await response.json()) as { value?: unknown[] }
  const items = Array.isArray(payload.value) ? payload.value : []
  return items.flatMap((entry) => {
    if (typeof entry !== 'object' || entry === null) return []
    const record = entry as Record<string, unknown>
    const id = typeof record.id === 'string' ? record.id : ''
    if (!id) return []
    return [
      {
        id,
        title: typeof record.title === 'string' ? record.title : 'Microsoft Form',
        rowCount: typeof record.rowCount === 'number' ? record.rowCount : 0,
      },
    ]
  })
}
