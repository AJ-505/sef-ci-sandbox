import { v } from 'convex/values'
import type { MutationCtx } from './_generated/server'
import { internalMutation } from './_generated/server'
import { notifyOffice } from './auth'
import type { Id } from './_generated/dataModel'

const DAY = 86_400_000
const STALE_DAYS = 3
const MAX_NUDGES = 6

/**
 * A source that stops sending is the quiet way a report goes wrong. This
 * runs daily and tells the Director's office which sources have gone quiet,
 * so the gap is found by us and not by the Vice-Chancellor.
 */
async function staleSources(ctx: MutationCtx) {
  const sources = await ctx.db.query('dataSources').collect()
  const cutoff = Date.now() - STALE_DAYS * DAY
  const stale = sources.filter(
    (source) => source.status === 'connected' && (source.lastResponseAt ?? source.lastSyncedAt ?? 0) < cutoff,
  )
  if (stale.length === 0) return { stale: 0, notified: false }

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

export const pingSource = internalMutation({
  args: { sourceId: v.id('dataSources') },
  returns: v.null(),
  handler: async (ctx, { sourceId }) => {
    await ctx.db.patch(sourceId as Id<'dataSources'>, { lastSyncedAt: Date.now() })
    return null
  },
})
