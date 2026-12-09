import type { Doc } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'
import type { Actor } from './access'
import { LOG_CATEGORY_LABELS, RESTRICTED_CATEGORIES, keepsNote } from './constants'
import type { LogCategory, SupportUnit } from './constants'

export function mayReveal(actor: Actor, unit: SupportUnit) {
	if (actor.layer === 'officer') return actor.unit === unit
	return actor.layer === 'director'
}

export function storedNote(category: LogCategory, note: string) {
	return {
		note: keepsNote(category) ? note.trim() : '',
		visibility: RESTRICTED_CATEGORIES.includes(category) ? ('restricted' as const) : ('team' as const),
	}
}

export function concernSummary(category: LogCategory, note: string) {
	if (keepsNote(category)) return note.trim()
	return `${LOG_CATEGORY_LABELS[category]}. The unit raised a concern and kept what was said private.`
}

export async function readableSignals<S extends Doc<'signals'>>(ctx: QueryCtx, actor: Actor, signals: S[]) {
	return Promise.all(
		signals.map(async (signal) => {
			if (signal.visibility !== 'restricted' || !signal.detail) {
				return { ...signal, redacted: false, revealable: false }
			}
			const log = signal.logId ? await ctx.db.get(signal.logId) : null
			return { ...signal, detail: '', redacted: true, revealable: log ? mayReveal(actor, log.unit) : false }
		}),
	)
}
