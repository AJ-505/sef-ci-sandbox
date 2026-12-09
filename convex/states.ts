/**
 * Every state machine in the app, written down in one place.
 *
 * The server checks a move against these tables before it makes it, and the
 * screens build their buttons from the same tables. The button on the page
 * and the rule on the server then read from the same source, so they cannot
 * drift apart.
 */

import type {
	AlertStatus,
	ElectionStatus,
	HousingIssueStatus,
	MentorStatus,
	MentorshipRequestStatus,
	ResponseStatus,
	SourceStatus,
	StaffLayer,
} from './constants'
import { ESCALATES_TO, STAFF_LAYER_RANK } from './constants'

export type SourceEvent =
	| 'sync_started'
	| 'sync_finished'
	| 'sync_failed'
	| 'sync_timed_out'
	| 'went_quiet'
	| 'answer_arrived'
	| 'paused'
	| 'resumed'

/**
 * A paused source stays paused. Nothing that happens during a sync, and no
 * webhook that arrives while it is paused, is allowed to wake it up. Only
 * a person can resume it.
 */
export const SOURCE_EVENTS: Record<
	SourceEvent,
	{ from: SourceStatus[]; to: SourceStatus }
> = {
	sync_started: {
		from: ['connected', 'needs_attention', 'error', 'syncing'],
		to: 'syncing',
	},
	sync_finished: { from: ['syncing'], to: 'connected' },
	sync_failed: { from: ['syncing'], to: 'error' },
	sync_timed_out: { from: ['syncing'], to: 'error' },
	went_quiet: { from: ['connected'], to: 'needs_attention' },
	answer_arrived: { from: ['needs_attention'], to: 'connected' },
	paused: {
		from: ['connected', 'syncing', 'needs_attention', 'error'],
		to: 'paused',
	},
	resumed: { from: ['paused'], to: 'connected' },
}

export function sourceEventAllowed(
	event: SourceEvent,
	status: SourceStatus,
): boolean {
	return SOURCE_EVENTS[event].from.includes(status)
}

/**
 * A response starts in review because we could not place it. It is either
 * placed (classified) or set aside (ignored). Reclassifying may send it back
 * to review, but it may never leave review without a person saying so.
 */
export const RESPONSE_TRANSITIONS: Record<ResponseStatus, ResponseStatus[]> = {
	needs_review: ['classified', 'ignored'],
	classified: ['needs_review'],
	ignored: [],
}

export function canMoveResponse(
	from: ResponseStatus,
	to: ResponseStatus,
): boolean {
	return RESPONSE_TRANSITIONS[from].includes(to)
}

export const MENTOR_REQUEST_TRANSITIONS: Record<
	MentorshipRequestStatus,
	MentorshipRequestStatus[]
> = {
	pending: ['matched', 'declined'],
	matched: [],
	active: [],
	completed: [],
	declined: [],
}

export const MENTOR_ASSIGNMENT_TRANSITIONS: Record<
	MentorshipRequestStatus,
	MentorshipRequestStatus[]
> = {
	pending: [],
	matched: ['active', 'declined'],
	active: ['matched', 'completed'],
	completed: [],
	declined: [],
}

export function canMoveMentorRequest(
	from: MentorshipRequestStatus,
	to: MentorshipRequestStatus,
): boolean {
	return MENTOR_REQUEST_TRANSITIONS[from].includes(to)
}

export function canMoveMentorAssignment(
	from: MentorshipRequestStatus,
	to: MentorshipRequestStatus,
): boolean {
	return MENTOR_ASSIGNMENT_TRANSITIONS[from].includes(to)
}

export const HOUSING_ISSUE_TRANSITIONS: Record<
	HousingIssueStatus,
	HousingIssueStatus[]
> = {
	open: ['in_progress', 'resolved'],
	in_progress: ['open', 'resolved'],
	resolved: [],
}

export function canMoveHousingIssue(
	from: HousingIssueStatus,
	to: HousingIssueStatus,
): boolean {
	return HOUSING_ISSUE_TRANSITIONS[from].includes(to)
}

export type IssueStep =
	| 'assign'
	| 'start'
	| 'escalate'
	| 'decide'
	| 'resolve'
	| 'note'

export const ISSUE_STEP_ORDER: IssueStep[] = [
	'assign',
	'start',
	'resolve',
	'escalate',
	'decide',
	'note',
]

export interface IssueState {
	status: AlertStatus
	layer: StaffLayer
	assignedStaffId?: string | null
}

export interface IssueActor {
	_id: string
	layer: StaffLayer
}

/**
 * An officer holds an issue only when it is named to them. An office holds
 * every issue at or below its own level.
 */
export function mayHandle(actor: IssueActor, issue: IssueState): boolean {
	if (actor.layer === 'officer') {
		return issue.assignedStaffId === actor._id
	}
	return STAFF_LAYER_RANK[actor.layer] >= STAFF_LAYER_RANK[issue.layer]
}

export function onMyDesk(actor: IssueActor, issue: IssueState): boolean {
	if (actor.layer === 'officer') return issue.assignedStaffId === actor._id
	return issue.layer === actor.layer
}

export function mayAssignTo(actor: IssueActor, target: { layer: StaffLayer }): boolean {
	return actor.layer !== 'officer' && STAFF_LAYER_RANK[target.layer] <= STAFF_LAYER_RANK[actor.layer]
}

/**
 * The reason a step is not allowed, or null when it is. The server refuses
 * the move with this message and the screen hides the button, both from
 * this one function.
 */
export function issueStepRefusal(
	step: IssueStep,
	actor: IssueActor,
	issue: IssueState,
): string | null {
	if (issue.status === 'resolved') return 'This issue is already solved.'
	if (step === 'assign' && actor.layer === 'officer') {
		return "Only the director's office or the Vice-Chancellor's office can hand out work."
	}
	if (step === 'decide') {
		if (actor.layer !== 'vc' || issue.layer !== 'vc') {
			return "Only the Vice-Chancellor's office can send a decision back."
		}
		return null
	}
	if (!mayHandle(actor, issue)) {
		return 'Only the person or office holding this issue can do that.'
	}
	if (step === 'start' && issue.status === 'in_progress') {
		return 'This issue is already being worked on.'
	}
	if (step === 'escalate' && !ESCALATES_TO[issue.layer]) {
		return "This issue is already with the Vice-Chancellor's office."
	}
	return null
}

export function issueStepsFor(
	actor: IssueActor,
	issue: IssueState,
): IssueStep[] {
	return ISSUE_STEP_ORDER.filter(
		(step) => issueStepRefusal(step, actor, issue) === null,
	)
}

export interface ElectionDates {
	nominationsOpenAt: number
	votingOpensAt: number
	votingClosesAt: number
}

/**
 * An election is in the phase its dates say it is in. Nothing stores that,
 * so nothing can be a day out of date.
 */
export function electionPhase(
	election: ElectionDates,
	now: number,
): ElectionStatus {
	if (now < election.nominationsOpenAt) return 'upcoming'
	if (now < election.votingOpensAt) return 'nominations'
	if (now < election.votingClosesAt) return 'voting'
	return 'closed'
}

export function electionInProgress(phase: ElectionStatus): boolean {
	return phase === 'nominations' || phase === 'voting'
}

/**
 * A mentor is at capacity when the live pairings have reached the capacity,
 * not when a stored flag says so. The stored flag can disagree with the
 * pairings, so the pairings are the truth.
 */
export function mentorStatusOf(
	mentor: { status: MentorStatus; capacity: number },
	activePairings: number,
): MentorStatus {
	if (mentor.status === 'inactive') return 'inactive'
	return activePairings >= mentor.capacity ? 'at_capacity' : 'available'
}
