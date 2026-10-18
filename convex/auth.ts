import { ConvexError, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { RESTRICTED_CATEGORIES, NO_NOTE_CATEGORIES, STAFF_LAYER_RANK, UNIT_LABELS } from './constants'
import type { LogCategory, NotificationKind, StaffLayer, SupportUnit } from './constants'
import { staffLayer } from './constants'
import { internalMutation } from './_generated/server'

export type Actor = Doc<'staff'>

const DAY = 86_400_000
const SESSION_DAYS = 14

export function newToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(24))
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Persona sign-in exists so the office can try every role before the
 * Microsoft sign-in is wired. Setting PERSONA_SIGN_IN=off closes the door,
 * and nothing else in the app changes when that happens.
 */
export function personaSignInEnabled(): boolean {
	return (process.env.PERSONA_SIGN_IN ?? 'on') !== 'off'
}

export async function findSession(ctx: QueryCtx, token: string) {
	if (!token) return null
	const session = await ctx.db
		.query('sessions')
		.withIndex('by_token', (q) => q.eq('token', token))
		.unique()
	if (!session || session.expiresAt < Date.now()) return null
	return session
}

export async function requireActor(ctx: QueryCtx, token: string): Promise<Actor> {
	const session = await findSession(ctx, token)
	if (!session) throw new ConvexError('Sign in before you make changes.')
	const actor = await ctx.db.get(session.staffId)
	if (!actor?.active) throw new ConvexError('That account is no longer active.')
	return actor
}

export async function actorFromToken(ctx: QueryCtx, token: string): Promise<Actor | null> {
	const session = await findSession(ctx, token)
	if (!session) return null
	const actor = await ctx.db.get(session.staffId)
	return actor?.active ? actor : null
}

export async function requireOutranks(ctx: QueryCtx, token: string, layer: StaffLayer): Promise<Actor> {
	const actor = await requireActor(ctx, token)
	if (!outranks(actor, layer)) throw new ConvexError('Your office cannot do this.')
	return actor
}

/**
 * For work that belongs to one unit, such as a housing issue or a mentor
 * match. The unit's own officers may do it, and so may the director's office
 * and above.
 */
export async function requireUnitOrOffice(
	ctx: QueryCtx,
	token: string,
	unit: SupportUnit,
	what: string,
): Promise<Actor> {
	const actor = await requireActor(ctx, token)
	if (actor.layer === 'officer' && actor.unit !== unit) {
		throw new ConvexError(`Only ${UNIT_LABELS[unit]} or the director's office can ${what}.`)
	}
	return actor
}

export function mayHandle(actor: Actor, alert: { layer: StaffLayer; assignedStaffId?: Id<'staff'> }) {
	if (actor.layer === 'officer') return alert.assignedStaffId === actor._id
	return STAFF_LAYER_RANK[actor.layer] >= STAFF_LAYER_RANK[alert.layer]
}

export function outranks(actor: Actor, layer: StaffLayer) {
	return STAFF_LAYER_RANK[actor.layer] >= STAFF_LAYER_RANK[layer]
}

export function ownsUnit(actor: Actor, unit: SupportUnit) {
	return actor.unit === unit
}

/**
 * The Vice-Chancellor's office reads numbers, not individual sensitive rows.
 * The unit that owns the record reads its own rows. The Director's office
 * sees that a student was seen, which is what they are accountable for.
 */
export function mayReadRestricted(actor: Actor, unit: SupportUnit) {
	if (actor.layer === 'officer') return actor.unit === unit
	return actor.layer === 'director'
}

export function visibilityFor(category: LogCategory): 'team' | 'restricted' {
	return RESTRICTED_CATEGORIES.includes(category) ? 'restricted' : 'team'
}

export function keepNote(category: LogCategory, note: string): string {
	return NO_NOTE_CATEGORIES.includes(category) ? '' : note.trim()
}

/**
 * A restricted record keeps its place in the story but hides its text. The
 * text comes back only through a reveal, and every reveal is written to the
 * audit log with the reason the reader gave.
 */
export function redactDetail(
	detail: string,
	visibility: 'team' | 'restricted' | undefined,
): { detail: string; redacted: boolean } {
	if (visibility === 'restricted' && detail.length > 0) {
		return { detail: '', redacted: true }
	}
	return { detail, redacted: false }
}

export function mayReveal(actor: Actor, unit: SupportUnit) {
	return mayReadRestricted(actor, unit)
}

export async function audit(
	ctx: MutationCtx,
	entry: {
		actorId?: Id<'staff'>;
		action: string;
		subject: string;
		subjectId?: string;
		studentId?: Id<'students'>;
		detail: string;
	},
) {
	await ctx.db.insert('auditLog', { at: Date.now(), ...entry })
}

export async function notify(
	ctx: MutationCtx,
	staffId: Id<'staff'>,
	message: { kind: NotificationKind; title: string; body: string; alertId?: Id<'alerts'> },
) {
	await ctx.db.insert('notifications', { staffId, createdAt: Date.now(), ...message })
}

export function newExpiry() {
	return Date.now() + SESSION_DAYS * DAY
}

export async function notifyOffice(
	ctx: MutationCtx,
	layer: StaffLayer,
	message: { kind: NotificationKind; title: string; body: string; alertId?: Id<'alerts'> },
) {
	const office = await ctx.db
		.query('staff')
		.withIndex('by_layer', (q) => q.eq('layer', layer))
		.take(50)
	for (const member of office) {
		if (member.active) await notify(ctx, member._id, message)
	}
}

export const requireOffice = internalMutation({
	args: { token: v.string(), layer: staffLayer },
	returns: v.null(),
	handler: async (ctx, { token, layer }) => {
		await requireOutranks(ctx, token, layer)
		return null
	},
})
