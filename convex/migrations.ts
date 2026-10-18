import { internalMutation } from './_generated/server'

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
