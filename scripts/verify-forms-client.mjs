import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import { fetchForm, fetchResponsePage, getAccessToken, listResponses } from '../convex/forms.client.ts'

const TENANT = 'mock-tenant'
const OWNER = 'mock-owner'
const FORM_ID = 'mock-form'

const QUESTIONS = [
  { id: 'q1', title: 'Student number' },
  { id: 'q2', title: 'How stressed have you felt this month?' },
]

const RESPONSES = [
  { id: 'r1', submitDate: '2026-09-01T10:00:00Z', answers: JSON.stringify([{ questionId: 'q1', answer: 'PAU001' }, { questionId: 'q2', answer: '5' }]) },
  { id: 'r2', submitDate: '2026-09-02T10:00:00Z', answers: JSON.stringify([{ questionId: 'q1', answer: 'PAU002' }, { questionId: 'q2', answer: '3' }]) },
  { id: 'r3', submitDate: '2026-09-03T10:00:00Z', answers: JSON.stringify([{ questionId: 'q1', answer: 'PAU003' }, { questionId: 'q2', answer: ['2', '4'] }]) },
]

let tokenCalls = 0
let responseUrlLog = []

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost')
  res.setHeader('content-type', 'application/json')
  if (req.method === 'POST' && url.pathname.endsWith('/oauth2/v2.0/token')) {
    tokenCalls += 1
    res.end(JSON.stringify({ access_token: 'mock-token-123', expires_in: 3600 }))
    return
  }
  if (url.pathname.endsWith(`/light/forms('${FORM_ID}')`)) {
    res.end(JSON.stringify({ id: FORM_ID, title: 'Mock Welfare Form', rowCount: RESPONSES.length, questions: QUESTIONS }))
    return
  }
  if (url.pathname.includes('/responses')) {
    responseUrlLog.push(url.search)
    const top = Number(url.searchParams.get('$top') ?? '100')
    const skip = Number(url.searchParams.get('$skip') ?? '0')
    res.end(JSON.stringify({ value: RESPONSES.slice(skip, skip + top) }))
    return
  }
  res.statusCode = 404
  res.end(JSON.stringify({ error: 'not found', path: url.pathname }))
})

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const address = server.address()
const baseUrl = `http://127.0.0.1:${address.port}`

const config = {
  baseUrl,
  tokenUrl: `${baseUrl}/${TENANT}/oauth2/v2.0/token`,
  tenantId: TENANT,
  clientId: 'mock-client',
  clientSecret: 'mock-secret',
  ownerType: 'user',
  ownerId: OWNER,
  formId: FORM_ID,
}

try {
  const token = await getAccessToken(config)
  assert.equal(token, 'mock-token-123', 'token parsed')
  assert.equal(tokenCalls, 1, 'one token call')

  const form = await fetchForm(config, token)
  assert.equal(form.title, 'Mock Welfare Form', 'form title')
  assert.equal(form.rowCount, 3, 'row count')
  assert.equal(form.questions.length, 2, 'questions parsed')

  const firstPage = await fetchResponsePage(config, token, 0, 2)
  assert.equal(firstPage.length, 2, 'page size respected')

  const pagesBefore = responseUrlLog.length
  const all = await listResponses(config, token, form, { pageSize: 2 })
  assert.equal(all.length, 3, 'paged through all responses')
  assert.equal(all[0].externalId, 'r1', 'external id')
  assert.equal(all[0].answers[0].question, 'Student number', 'question title mapped')
  assert.equal(all[0].answers[0].answer, 'PAU001', 'answer value')
  assert.equal(all[2].answers[1].answer, '2, 4', 'multi-value answer joined')
  assert.equal(new Date(all[1].submittedAt).toISOString(), '2026-09-02T10:00:00.000Z', 'date parsed')
  assert.equal(responseUrlLog.length - pagesBefore, 2, 'two paged requests (2 + 1)')

  console.log('forms.client verification passed')
  console.log(JSON.stringify({ token: 'ok', forms: 1, responses: all.length, pages: responseUrlLog.length }, null, 2))
} finally {
  server.close()
}
