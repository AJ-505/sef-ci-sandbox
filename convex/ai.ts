import { OpenRouter } from '@openrouter/sdk'
import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'
import { internal } from './_generated/api'
import { action, internalQuery } from './_generated/server'
import { DOMAIN_LABELS, RISK_LABELS, STAFF_LAYER_LABELS, UNIT_LABELS } from './constants'
import type { Severity, StaffLayer } from './constants'
import { allOpen } from './issues'

const MODEL = process.env.OPENROUTER_MODEL ?? 'anthropic/claude-haiku-5.5'
const TEMPERATURE = 0.3
const DAY = 86_400_000
const PERIOD_LIMIT = 2000
const URGENT_SHOWN = 6

const PLAIN_LANGUAGE =
  'You write for non-technical university staff at Pan-Atlantic University. Use plain everyday words. ' +
  'Never use the words signals, ingestion, pipeline, touchpoint, escalation layer, or any acronym. ' +
  'Write short sentences with the verb first. Name offices by what they do. Do not invent facts or numbers.'

const SEVERITY_ORDER: Severity[] = ['critical', 'high', 'medium', 'low']

type ChatResponse = Awaited<ReturnType<OpenRouter['chat']['send']>>

function apiKey() {
  const key = process.env.OPENROUTER_API_KEY
  if (!key) throw new ConvexError('The writing helper is not set up yet. Ask the technical team to add the OpenRouter key.')
  return key
}

function textOf(response: ChatResponse) {
  const content = (response as { choices?: Array<{ message?: { content?: unknown } }> }).choices?.[0]?.message?.content
  if (typeof content === 'string') return content.trim()
  if (!Array.isArray(content)) return ''
  return content
    .map((part) => (typeof part === 'object' && part !== null && 'text' in part && typeof part.text === 'string' ? part.text : ''))
    .join('')
    .trim()
}

async function write(system: string, user: string, maxTokens: number) {
  const client = new OpenRouter({ apiKey: apiKey() })
  let response: ChatResponse
  try {
    response = await client.chat.send({
      chatRequest: {
        model: MODEL,
        messages: [
          { role: 'system', content: `${PLAIN_LANGUAGE} ${system}` },
          { role: 'user', content: user },
        ],
        temperature: TEMPERATURE,
        reasoning: { effort: 'none' },
        maxTokens,
        stream: false,
      },
    })
  } catch {
    throw new ConvexError('The writing helper is busy right now. Please try again in a minute.')
  }
  const text = textOf(response)
  if (!text) throw new ConvexError('The writing helper returned nothing. Please try again.')
  return text
}

function day(timestamp: number) {
  return new Date(timestamp).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' })
}

function daysBetween(from: number, to: number) {
  return Math.max(0, Math.floor((to - from) / DAY))
}

const severityCounts = v.object({ critical: v.number(), high: v.number(), medium: v.number(), low: v.number() })
const ranked = v.array(v.object({ name: v.string(), count: v.number() }))

const digestFactsShape = v.object({
    total: v.number(),
    byLayer: v.object({ vc: v.number(), director: v.number(), officer: v.number() }),
    bySeverity: severityCounts,
    pastDue: v.number(),
    unassigned: v.number(),
    noticedThisWeek: v.number(),
    urgent: v.array(
      v.object({ summary: v.string(), severity: v.string(), unit: v.string(), desk: v.string(), waitingDays: v.number() }),
    ),
})

export const digestFacts = internalQuery({
  args: { now: v.number() },
  returns: digestFactsShape,
  handler: async (ctx, { now }) => {
    const open = await allOpen(ctx)
    const byLayer: Record<StaffLayer, number> = { vc: 0, director: 0, officer: 0 }
    const bySeverity: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 }
    for (const alert of open) {
      byLayer[alert.layer] += 1
      bySeverity[alert.severity] += 1
    }
    const pastDue = open.filter((alert) => alert.dueAt < now).length
    const unassigned = open.filter((alert) => (alert.layer) === 'director' && !alert.assignedStaffId).length
    const noticed = await ctx.db
      .query('signals')
      .withIndex('by_occurred_at', (q) => q.gte('occurredAt', now - 7 * DAY))
      .take(PERIOD_LIMIT)
    const urgent = [...open]
      .sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) || a.createdAt - b.createdAt)
      .slice(0, URGENT_SHOWN)
      .map((alert) => ({
        summary: alert.summary,
        severity: alert.severity,
        unit: UNIT_LABELS[alert.assignedUnit],
        desk: STAFF_LAYER_LABELS[alert.layer],
        waitingDays: daysBetween(alert.createdAt, now),
      }))
    return { total: open.length, byLayer, bySeverity, pastDue, unassigned, noticedThisWeek: noticed.length, urgent }
  },
})

export const digest = action({
  args: {},
  returns: v.object({ text: v.string(), writtenAt: v.number() }),
  handler: async (ctx): Promise<{ text: string; writtenAt: number }> => {
    const now = Date.now()
    const facts: Infer<typeof digestFactsShape> = await ctx.runQuery(internal.ai.digestFacts, { now })
    const urgentLines = facts.urgent.map(
      (item) => `- ${item.severity}: ${item.summary} (${item.unit}, now with ${item.desk}, waiting ${item.waitingDays} days)`,
    )
    const user = [
      `Open issues: ${facts.total}. Critical ${facts.bySeverity.critical}, high ${facts.bySeverity.high}, medium ${facts.bySeverity.medium}, low ${facts.bySeverity.low}.`,
      `With the Vice-Chancellor's office: ${facts.byLayer.vc}. With the director's office: ${facts.byLayer.director}, of which ${facts.unassigned} have nobody assigned. With officers: ${facts.byLayer.officer}.`,
      `Past their due date: ${facts.pastDue}. New things recorded about students in the last 7 days: ${facts.noticedThisWeek}.`,
      `Most serious open issues:\n${urgentLines.join('\n') || '- None.'}`,
      'Write at most four short sentences for the Director of Student Affairs: what matters today and what to do first. No headings, no lists.',
    ].join('\n')
    const text = await write('This is the daily brief at the top of the home screen.', user, 260)
    return { text, writtenAt: now }
  },
})

const issueFactsShape = v.union(
    v.null(),
    v.object({
      kind: v.string(),
      severity: v.string(),
      unit: v.string(),
      desk: v.string(),
      summary: v.string(),
      createdAt: v.number(),
      student: v.string(),
      trail: v.array(v.string()),
      history: v.array(v.string()),
    }),
)

export const issueFacts = internalQuery({
  args: { alertId: v.id('alerts') },
  returns: issueFactsShape,
  handler: async (ctx, { alertId }) => {
    const alert = await ctx.db.get(alertId)
    if (!alert) return null
    const student = await ctx.db.get(alert.studentId)
    const trail = await ctx.db
      .query('signals')
      .withIndex('by_student_occurred', (q) => q.eq('studentId', alert.studentId))
      .order('desc')
      .take(8)
    const history = await ctx.db
      .query('issueEvents')
      .withIndex('by_alert_and_at', (q) => q.eq('alertId', alertId))
      .order('desc')
      .take(10)
    return {
      kind: RISK_LABELS[alert.type],
      severity: alert.severity,
      unit: UNIT_LABELS[alert.assignedUnit],
      desk: STAFF_LAYER_LABELS[alert.layer],
      summary: alert.summary,
      createdAt: alert.createdAt,
      student: student ? `${student.programme}, year ${student.yearOfStudy}, ${student.school}` : 'Student record missing',
      trail: trail.map((signal) => `- ${day(signal.occurredAt)}: ${signal.title}. ${signal.detail}`),
      history: history.map((event) => `- ${day(event.at)}: ${event.kind}${event.note ? `. ${event.note}` : ''}`),
    }
  },
})

export const summarizeIssue = action({
  args: { alertId: v.id('alerts') },
  returns: v.object({ text: v.string() }),
  handler: async (ctx, { alertId }): Promise<{ text: string }> => {
    const facts: Infer<typeof issueFactsShape> = await ctx.runQuery(internal.ai.issueFacts, { alertId })
    if (!facts) throw new ConvexError('This issue no longer exists.')
    const user = [
      `Issue: ${facts.summary}. Kind: ${facts.kind}. How serious: ${facts.severity}. Handled by: ${facts.unit}. Now with: ${facts.desk}. Raised ${day(facts.createdAt)}.`,
      `Student: ${facts.student}.`,
      `What we know about the student recently:\n${facts.trail.join('\n') || '- Nothing else recorded.'}`,
      `What staff have done:\n${facts.history.join('\n') || '- Nothing yet.'}`,
      'Write three short sentences: what is going on, how serious it is, and the next step you suggest. Do not use the student name.',
    ].join('\n')
    return { text: await write('This sits at the top of a single issue page.', user, 220) }
  },
})

const reportFactsShape = v.object({
    raised: v.number(),
    bySeverity: severityCounts,
    solved: v.number(),
    openNow: v.number(),
    withVc: v.number(),
    noticed: v.number(),
    topAreas: ranked,
    topUnits: ranked,
})

export const reportFacts = internalQuery({
  args: { from: v.number(), to: v.number() },
  returns: reportFactsShape,
  handler: async (ctx, { from, to }) => {
    const raised = await ctx.db
      .query('alerts')
      .withIndex('by_created_at', (q) => q.gte('createdAt', from).lte('createdAt', to))
      .take(PERIOD_LIMIT)
    const solved = await ctx.db
      .query('alerts')
      .withIndex('by_status_and_resolved_at', (q) => q.eq('status', 'resolved').gte('resolvedAt', from).lte('resolvedAt', to))
      .take(PERIOD_LIMIT)
    const open = await allOpen(ctx)
    const noticed = await ctx.db
      .query('signals')
      .withIndex('by_occurred_at', (q) => q.gte('occurredAt', from).lte('occurredAt', to))
      .take(PERIOD_LIMIT * 5)

    const bySeverity: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 }
    for (const alert of raised) bySeverity[alert.severity] += 1
    const areas = new Map<string, number>()
    for (const signal of noticed) areas.set(DOMAIN_LABELS[signal.domain], (areas.get(DOMAIN_LABELS[signal.domain]) ?? 0) + 1)
    const units = new Map<string, number>()
    for (const alert of raised) units.set(UNIT_LABELS[alert.assignedUnit], (units.get(UNIT_LABELS[alert.assignedUnit]) ?? 0) + 1)
    const top = (counts: Map<string, number>) =>
      [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count }))

    return {
      raised: raised.length,
      bySeverity,
      solved: solved.length,
      openNow: open.length,
      withVc: open.filter((alert) => alert.layer === 'vc').length,
      noticed: noticed.length,
      topAreas: top(areas),
      topUnits: top(units),
    }
  },
})

export const draftReport = action({
  args: { from: v.number(), to: v.number() },
  returns: v.object({
    markdown: v.string(),
    facts: v.object({
      raised: v.number(),
      solved: v.number(),
      openNow: v.number(),
      withVc: v.number(),
      noticed: v.number(),
    }),
  }),
  handler: async (ctx, { from, to }): Promise<{ markdown: string; facts: { raised: number; solved: number; openNow: number; withVc: number; noticed: number } }> => {
    if (to <= from) throw new ConvexError('Pick an end date after the start date.')
    const facts: Infer<typeof reportFactsShape> = await ctx.runQuery(internal.ai.reportFacts, { from, to })
    const list = (rows: Array<{ name: string; count: number }>) => rows.map((row) => `- ${row.name}: ${row.count}`).join('\n') || '- None.'
    const user = [
      `Period: ${day(from)} to ${day(to)}.`,
      `Issues raised: ${facts.raised} (critical ${facts.bySeverity.critical}, high ${facts.bySeverity.high}, medium ${facts.bySeverity.medium}, low ${facts.bySeverity.low}).`,
      `Issues solved: ${facts.solved}. Open today: ${facts.openNow}, of which ${facts.withVc} wait for the Vice-Chancellor's office.`,
      `Things recorded about students: ${facts.noticed}.`,
      `Areas that came up most:\n${list(facts.topAreas)}`,
      `Offices that received the most issues:\n${list(facts.topUnits)}`,
      'Write a report for university management in markdown. Use these sections as level-two headings: Summary, What came up, What we solved, What needs a decision. Two to four short sentences or bullets per section. Use the numbers above and no others.',
    ].join('\n')
    const markdown = await write('This is a report for university management. It is edited and then printed.', user, 700)
    return {
      markdown,
      facts: { raised: facts.raised, solved: facts.solved, openNow: facts.openNow, withVc: facts.withVc, noticed: facts.noticed },
    }
  },
})
