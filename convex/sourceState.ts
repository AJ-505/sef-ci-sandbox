import { ConvexError } from 'convex/values'
import type { Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import type { SourceStatus } from './constants'
import type { SourceEvent } from './states'
import { SOURCE_EVENTS } from './states'

/**
 * Moves a data source to the status an event calls for. The move only
 * happens when the source is in a state the event is allowed from, so a
 * source that somebody paused stays paused no matter what a sync does.
 *
 * The extra fields are always written, because they record what happened
 * even when the status itself does not move.
 */
export async function applySourceEvent(
	ctx: MutationCtx,
	sourceId: Id<'dataSources'>,
	event: SourceEvent,
	patch: Record<string, unknown> = {},
): Promise<SourceStatus> {
	const source = await ctx.db.get(sourceId)
	if (!source) throw new ConvexError('Data source not found.')
	const rule = SOURCE_EVENTS[event]
	const status = rule.from.includes(source.status) ? rule.to : source.status
	await ctx.db.patch(sourceId, { status, ...patch })
	return status
}
