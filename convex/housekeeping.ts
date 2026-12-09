import { v } from 'convex/values'
import type { MutationCtx } from './_generated/server'
import { internalMutation } from './_generated/server'
import { notifyOffice } from './inbox'
import { applySourceEvent } from './sourceState'

const DAY = 86_400_000
const STALE_DAYS = 3
const MAX_NUDGES = 6
const STALE_RUN_MS = 30 * 60 * 1000
const SESSION_BATCH = 500
const RUN_BATCH = 200

/**
 * A source that stops sending is the quiet way a report goes wrong. This
 * runs daily and tells the Director's office which sources have gone quiet.
 * A quiet source is marked as needing attention, so the card on the screen
 * stops looking healthy when the data has stopped.
 */
async function staleSources(ctx: MutationCtx) {
  const sources = await ctx.db.query('dataSources').collect()
  const cutoff = Date.now() - STALE_DAYS * DAY
  const stale = sources.filter(
    (source) =>
      source.status === 'connected' &&
      source.createdAt < cutoff &&
      (source.lastResponseAt ?? source.lastSyncedAt ?? 0) < cutoff,
  )
  if (stale.length === 0) return { stale: 0, notified: false }

  for (const source of stale) {
    await applySourceEvent(ctx, source._id, 'went_quiet')
  }

  const names = stale.slice(0, MAX_NUDGES).map((source) => `${source.name} (${source.provider.replace(/_/g, ' ')})`)
  await notifyOffice(ctx, 'director', {
    kind: 'source_synced',
    title: `${stale.length} source${stale.length === 1 ? '' : 's'} have gone quiet`,
    body: `No response for ${STALE_DAYS} days from: ${names.join(', ')}. Check the connection before the next report.`,
  })
  return { stale: stale.length, notified: true }
}

export const daily = internalMutation({
  args: {},
  returns: v.object({ stale: v.number(), notified: v.boolean() }),
  handler: async (ctx) => await staleSources(ctx),
})

/**
 * A sync that never finished. The action that runs a sync can be killed
 * before it says how it went, so this closes the run and tells the source
 * that something went wrong.
 */
export const sweepRuns = internalMutation({
  args: {},
  returns: v.object({ closed: v.number() }),
  handler: async (ctx) => {
    const cutoff = Date.now() - STALE_RUN_MS
    const runs = await ctx.db
      .query('ingestionRuns')
      .withIndex('by_started_at', (q) => q.lte('startedAt', cutoff))
      .take(RUN_BATCH)
    let closed = 0
    for (const run of runs) {
      if (run.status !== 'running') continue
      const message = 'The sync stopped before it finished.'
      await ctx.db.patch(run._id, { status: 'timeout', finishedAt: Date.now(), error: message })
      await applySourceEvent(ctx, run.sourceId, 'sync_timed_out', { lastError: message })
      closed += 1
    }
    return { closed }
  },
})

/**
 * Sessions that have expired. The index on the expiry date exists for this
 * sweep, so an old session is removed whether or not that person signs in
 * again.
 */
export const sweepSessions = internalMutation({
  args: {},
  returns: v.object({ removed: v.number() }),
  handler: async (ctx) => {
    const now = Date.now()
    const expired = await ctx.db
      .query('sessions')
      .withIndex('by_expires_at', (q) => q.lte('expiresAt', now))
      .take(SESSION_BATCH)
    for (const session of expired) await ctx.db.delete(session._id)
    return { removed: expired.length }
  },
})

export const pingSource = internalMutation({
  args: { sourceId: v.id('dataSources') },
  returns: v.null(),
  handler: async (ctx, { sourceId }) => {
    await ctx.db.patch(sourceId, { lastSyncedAt: Date.now() })
    return null
  },
})
