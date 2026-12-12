import { ConvexError, v } from 'convex/values'
import { internalAction, internalMutation } from './_generated/server'
import { api, internal } from './_generated/api'
import { DEFAULT_RULES } from './classification'
import { DEMO_TEMPLATES } from './demoForms'

const DEMO_COUNTS: Record<string, number> = {
  'welfare-checkin': 90,
  'wellbeing-pulse': 70,
  'hostel-report': 55,
  'financial-aid': 45,
  'experience-survey': 65,
  'workstudy-hours': 40,
}

export const insertRules = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query('classificationRules').take(1)
    if (existing.length > 0) return { inserted: 0 }
    for (const rule of DEFAULT_RULES) {
      await ctx.db.insert('classificationRules', {
        name: rule.name,
        kind: rule.kind,
        targetQuestion: rule.targetQuestion,
        keywords: rule.keywords,
        domain: rule.domain,
        risk: rule.risk,
        severity: rule.severity,
        priority: rule.priority,
        enabled: true,
        builtIn: true,
        notes: `Built-in ${rule.kind} rule for ${rule.domain}.`,
      })
    }
    return { inserted: DEFAULT_RULES.length }
  },
})

export const clearSources = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const table of ['sourceResponses', 'ingestionRuns'] as const) {
      const rows = await ctx.db.query(table).collect()
      for (const row of rows) await ctx.db.delete(row._id)
    }
    const sources = await ctx.db.query('dataSources').collect()
    for (const source of sources) {
      const signals = await ctx.db.query('signals').withIndex('by_data_source', (q) => q.eq('dataSourceId', source._id)).collect()
      for (const signal of signals) await ctx.db.delete(signal._id)
      await ctx.db.delete(source._id)
    }
  },
})

export const seedSources = internalAction({
  args: { responses: v.optional(v.number()) },
  handler: async (ctx, { responses }) => {
    await ctx.runMutation(internal.seedSources.clearSources, {})
    await ctx.runMutation(internal.seedSources.insertRules, {})
    const token = await ctx.runMutation(internal.session.mintForSeed, { email: 'folake.adeyemi@pau.edu.ng' })
    if (!token) throw new ConvexError('Seed needs the Director of Student Affairs to exist first.')
    const created: string[] = []
    for (const template of DEMO_TEMPLATES) {
      const id = await ctx.runAction(api.forms.connectDemo, {
        token,
        templateKey: template.key,
        count: responses ?? DEMO_COUNTS[template.key] ?? 50,
      })
      created.push(id)
    }
    return { sources: created.length }
  },
})
