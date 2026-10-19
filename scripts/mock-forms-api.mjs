import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'

const DEFAULT_PORT = 8790

export function createMockFormsApi(options = {}) {
  const tenant = options.tenant ?? 'mock-tenant'
  const owner = options.owner ?? 'mock-owner'
  const secret = options.secret ?? 'mock-secret'
  const students = options.students ?? ['PAU/2025/0064', 'PAU/2024/0136']

  const forms = [
    {
      id: 'welfare-checkin',
      title: 'Student Welfare Check-in',
      questions: [
        { id: 'q1', title: 'Student number' },
        { id: 'q2', title: 'How stressed have you felt this month?' },
        { id: 'q3', title: 'What is worrying you most right now?' },
      ],
      responses: [
        { scale: '4', narrative: 'I am stressed about the workload and feel lonely on campus.' },
        { scale: '2', narrative: 'My anxiety is overwhelming and I barely sleep.' },
        { scale: '3', narrative: 'I need help with school fees before registration closes.' },
        { scale: '1', narrative: 'I have been thinking about ending my life and I need help today.' },
        { scale: '2', narrative: 'The hostel has no water and it is a health risk.' },
        { scale: '4', narrative: 'Classes are going well and I feel supported.' },
        { scale: '1', narrative: 'I cannot afford my transport and I am in debt.' },
        { scale: '3', narrative: 'I am homesick and it is hard to make friends here.' },
        { scale: '2', narrative: 'There is no electricity in the hostel and I cannot study.' },
        { scale: '5', narrative: 'I am doing fine this semester and settling into campus life.' },
        { scale: '1', narrative: 'I have been having thoughts of self-harm and I do not feel safe.' },
      ],
    },
    {
      id: 'hostel-report',
      title: 'Hostel Maintenance Report',
      questions: [
        { id: 'q1', title: 'Student number' },
        { id: 'q2', title: 'Describe the issue you are facing' },
      ],
      responses: [
        { narrative: 'The tap in the bathroom has been leaking for a month.' },
        { narrative: 'My roommate conflict has escalated and I need a room allocation change.' },
        { narrative: 'There is no water in the hostel and it is a health risk.' },
        { narrative: 'No complaints. Everything is in order.' },
      ],
    },
  ]

  function responseRows(form) {
    return form.responses.map((entry, index) => {
      const answers = [{ questionId: 'q1', answer: students[index % students.length] }]
      if (entry.scale) answers.push({ questionId: 'q2', answer: entry.scale })
      if (form.questions.length > 2) {
        answers.push({ questionId: form.questions[2].id, answer: entry.narrative })
      } else {
        answers.push({ questionId: 'q2', answer: entry.narrative })
      }
      return {
        id: `${form.id}-${index + 1}`,
        submitDate: new Date(Date.UTC(2026, 9, 1 + index, 9, 0, 0)).toISOString(),
        responder: `student${index + 1}@pau.edu.ng`,
        answers: JSON.stringify(answers),
      }
    })
  }

  function json(res, body, status = 200) {
    res.writeHead(status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(body))
  }

  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const path = decodeURIComponent(url.pathname)

    if (req.method === 'POST' && path.endsWith('/oauth2/v2.0/token')) {
      let body = ''
      req.on('data', (chunk) => {
        body += chunk
      })
      req.on('end', () => {
        const params = new URLSearchParams(body)
        if (params.get('client_secret') !== secret) return json(res, { error: 'invalid_client' }, 401)
        json(res, { access_token: 'mock-token', expires_in: 3600, token_type: 'Bearer' })
      })
      return
    }

    if (req.method !== 'GET') return json(res, { error: 'method_not_allowed' }, 405)
    if (!path.startsWith(`/formapi/api/${tenant}/users/${owner}/light/forms`)) {
      return json(res, { error: 'not_found', path }, 404)
    }

    const formMatch = path.match(/\/light\/forms\('([^']+)'\)$/)
    if (formMatch) {
      const form = forms.find((entry) => entry.id === formMatch[1])
      if (!form) return json(res, { error: 'form_not_found' }, 404)
      return json(res, { id: form.id, title: form.title, rowCount: form.responses.length, questions: form.questions })
    }

    const responsesMatch = path.match(/\/light\/forms\('([^']+)'\)\/responses$/)
    if (responsesMatch) {
      const form = forms.find((entry) => entry.id === responsesMatch[1])
      if (!form) return json(res, { error: 'form_not_found' }, 404)
      const top = Number(url.searchParams.get('$top') ?? '100')
      const skip = Number(url.searchParams.get('$skip') ?? '0')
      const rows = responseRows(form)
      return json(res, { value: rows.slice(skip, skip + top) })
    }

    if (path.endsWith('/light/forms')) {
      return json(res, {
        value: forms.map((form) => ({ id: form.id, title: form.title, rowCount: form.responses.length })),
      })
    }

    return json(res, { error: 'not_found', path }, 404)
  })

  return {
    tenant,
    owner,
    secret,
    listen: (port = DEFAULT_PORT) =>
      new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server))),
    close: () => new Promise((resolve) => server.close(resolve)),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const api = createMockFormsApi({
    students: (process.env.MOCK_STUDENTS ?? 'PAU/2025/0064,PAU/2024/0136').split(','),
  })
  await api.listen(Number(process.env.PORT ?? DEFAULT_PORT))
  console.log(`mock Forms API on http://127.0.0.1:${process.env.PORT ?? DEFAULT_PORT}`)
  console.log(`tenant ${api.tenant} · owner ${api.owner}`)
}
