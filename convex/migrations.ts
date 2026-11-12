import { internalMutation } from './_generated/server'
import type { Doc } from './_generated/dataModel'

const BATCH = 200

/**
 * Signals written before the log link existed cannot be revealed, because the
 * reveal needs the log row that carries the unit. This fills the link in for
 * records that already exist. It is safe to run more than once.
 */
export const linkSignalsToLogs = internalMutation({
  args: {},
  handler: async (ctx) => {
    const signals = await ctx.db.query('signals').collect()
    const logs = await ctx.db.query('logs').collect()
    const byStudent = new Map<string, typeof logs>()
    for (const log of logs) {
      const key = `${log.studentId}`
      byStudent.set(key, [...(byStudent.get(key) ?? []), log])
    }

    let linked = 0
    let scanned = 0
    for (const signal of signals.slice(0, BATCH * 20)) {
      scanned += 1
      if (signal.logId) continue
      const candidates = byStudent.get(`${signal.studentId}`) ?? []
      const match = candidates.find((log) => log.occurredAt === signal.occurredAt)
      if (!match) continue
      await ctx.db.patch(signal._id, { logId: match._id })
      linked += 1
    }
    return { scanned, linked, total: signals.length }
  },
})

/**
 * Fields that older versions of the app stored and nothing reads now. They
 * are removed once, so that the schema can leave them behind.
 */
export const dropStaleFields = internalMutation({
  args: {},
  handler: async (ctx) => {
    const sources = await ctx.db.query('dataSources').collect()
    let clearedSources = 0
    for (const source of sources) {
      if (!('counts' in source)) continue
      const { counts: _counts, ...rest } = source as Doc<'dataSources'> & {
        counts?: unknown
      }
      await ctx.db.replace(source._id, rest)
      clearedSources += 1
    }
    const elections = await ctx.db.query('elections').collect()
    let clearedElections = 0
    for (const election of elections) {
      if (!('status' in election)) continue
      const { status: _status, ...rest } = election as Doc<'elections'> & {
        status?: string
      }
      await ctx.db.replace(election._id, rest)
      clearedElections += 1
    }
    return { clearedSources, clearedElections }
  },
})
