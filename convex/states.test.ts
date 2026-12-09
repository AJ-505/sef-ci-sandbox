import { describe, expect, it } from "vitest";
import {
	canMoveHousingIssue,
	canMoveMentorAssignment,
	canMoveMentorRequest,
	canMoveResponse,
	electionInProgress,
	electionPhase,
	issueStepRefusal,
	issueStepsFor,
	mayAssignTo,
	mayHandle,
	mentorStatusOf,
	onMyDesk,
	sourceEventAllowed,
} from "./states";

const DAY = 86_400_000;

describe("the data source machine", () => {
	it("never wakes a paused source, whatever happens to it", () => {
		for (const event of [
			"sync_started",
			"sync_finished",
			"sync_failed",
			"sync_timed_out",
			"went_quiet",
		] as const) {
			expect(sourceEventAllowed(event, "paused")).toBe(false);
		}
		expect(sourceEventAllowed("resumed", "paused")).toBe(true);
	});

	it("lets a sync start from every state except a paused one", () => {
		expect(sourceEventAllowed("sync_started", "connected")).toBe(true);
		expect(sourceEventAllowed("sync_started", "needs_attention")).toBe(true);
		expect(sourceEventAllowed("sync_started", "error")).toBe(true);
		expect(sourceEventAllowed("sync_started", "paused")).toBe(false);
	});

	it("only lets a quiet source be marked as needing attention", () => {
		expect(sourceEventAllowed("went_quiet", "connected")).toBe(true);
		expect(sourceEventAllowed("went_quiet", "error")).toBe(false);
		expect(sourceEventAllowed("went_quiet", "needs_attention")).toBe(false);
	});

	it("lets an answer wake a quiet source but never end a sync", () => {
		expect(sourceEventAllowed("answer_arrived", "needs_attention")).toBe(true);
		expect(sourceEventAllowed("answer_arrived", "syncing")).toBe(false);
		expect(sourceEventAllowed("answer_arrived", "error")).toBe(false);
		expect(sourceEventAllowed("answer_arrived", "paused")).toBe(false);
	});
});

describe("the form response machine", () => {
	it("does not let a response leave review without a person", () => {
		expect(canMoveResponse("needs_review", "classified")).toBe(true);
		expect(canMoveResponse("needs_review", "ignored")).toBe(true);
		expect(canMoveResponse("classified", "needs_review")).toBe(true);
		expect(canMoveResponse("classified", "ignored")).toBe(false);
		expect(canMoveResponse("ignored", "classified")).toBe(false);
		expect(canMoveResponse("ignored", "needs_review")).toBe(false);
	});
});

describe("the mentorship machines", () => {
	it("does not let a request be anything but matched or declined", () => {
		expect(canMoveMentorRequest("pending", "matched")).toBe(true);
		expect(canMoveMentorRequest("pending", "declined")).toBe(true);
		expect(canMoveMentorRequest("pending", "completed")).toBe(false);
		expect(canMoveMentorRequest("matched", "pending")).toBe(false);
	});

	it("does not let a finished pairing be pushed back to pending", () => {
		expect(canMoveMentorAssignment("active", "completed")).toBe(true);
		expect(canMoveMentorAssignment("matched", "active")).toBe(true);
		expect(canMoveMentorAssignment("completed", "pending")).toBe(false);
		expect(canMoveMentorAssignment("completed", "active")).toBe(false);
		expect(canMoveMentorAssignment("active", "pending")).toBe(false);
	});
});

describe("the housing issue machine", () => {
	it("does not let a closed issue be opened again", () => {
		expect(canMoveHousingIssue("open", "in_progress")).toBe(true);
		expect(canMoveHousingIssue("open", "resolved")).toBe(true);
		expect(canMoveHousingIssue("in_progress", "resolved")).toBe(true);
		expect(canMoveHousingIssue("resolved", "open")).toBe(false);
		expect(canMoveHousingIssue("resolved", "in_progress")).toBe(false);
	});
});

describe("the issue machine", () => {
	it("holds an issue with the office that owns it", () => {
		expect(mayHandle({ _id: "s1", layer: "officer" }, { status: "open", layer: "officer", assignedStaffId: "s1" })).toBe(true);
		expect(mayHandle({ _id: "s2", layer: "officer" }, { status: "open", layer: "officer", assignedStaffId: "s1" })).toBe(false);
		expect(mayHandle({ _id: "s1", layer: "director" }, { status: "open", layer: "officer" })).toBe(true);
		expect(mayHandle({ _id: "s1", layer: "director" }, { status: "open", layer: "vc" })).toBe(false);
	});

	it("puts an issue on one desk only", () => {
		const issue = { status: "open" as const, layer: "director" as const, assignedStaffId: "s1" };
		expect(onMyDesk({ _id: "s1", layer: "officer" }, issue)).toBe(true);
		expect(onMyDesk({ _id: "s2", layer: "officer" }, issue)).toBe(false);
		expect(onMyDesk({ _id: "d1", layer: "director" }, issue)).toBe(true);
		expect(onMyDesk({ _id: "v1", layer: "vc" }, issue)).toBe(false);
	});

	it("lets an office hand work only to itself or the offices below it", () => {
		const officer = { _id: "s1", layer: "officer" as const };
		const director = { _id: "d1", layer: "director" as const };
		const vc = { _id: "v1", layer: "vc" as const };
		expect(mayAssignTo(officer, { layer: "officer" })).toBe(false);
		expect(mayAssignTo(director, { layer: "officer" })).toBe(true);
		expect(mayAssignTo(director, { layer: "director" })).toBe(true);
		expect(mayAssignTo(director, { layer: "vc" })).toBe(false);
		expect(mayAssignTo(vc, { layer: "vc" })).toBe(true);
	});

	it("does not offer an officer the step of handing work to somebody else", () => {
		const officer = { _id: "s1", layer: "officer" as const };
		const issue = { status: "assigned" as const, layer: "officer" as const, assignedStaffId: "s1" };
		expect(issueStepsFor(officer, issue)).not.toContain("assign");
		expect(issueStepRefusal("assign", officer, issue)).toMatch(/director's office/i);
	});

	it("offers the decision back only to the Vice-Chancellor's office", () => {
		const vc = { _id: "v1", layer: "vc" as const };
		expect(issueStepsFor(vc, { status: "open", layer: "vc" })).toContain("decide");
		expect(issueStepsFor({ _id: "d1", layer: "director" }, { status: "open", layer: "vc" })).not.toContain("decide");
		expect(issueStepRefusal("decide", { _id: "d1", layer: "director" }, { status: "open", layer: "vc" })).toMatch(/Vice-Chancellor/i);
	});

	it("does not offer to start work that has already been started", () => {
		const actor = { _id: "s1", layer: "officer" as const };
		const issue = { status: "in_progress" as const, layer: "officer" as const, assignedStaffId: "s1" };
		expect(issueStepsFor(actor, issue)).not.toContain("start");
	});

	it("does not offer to move an issue that is already at the top", () => {
		const vc = { _id: "v1", layer: "vc" as const };
		expect(issueStepsFor(vc, { status: "open", layer: "vc" })).not.toContain("escalate");
	});

	it("offers nothing at all once the issue is solved", () => {
		const director = { _id: "d1", layer: "director" as const };
		expect(issueStepsFor(director, { status: "resolved", layer: "officer" })).toEqual([]);
	});
});

describe("the election machine", () => {
	const dates = {
		nominationsOpenAt: 1000 * DAY,
		votingOpensAt: 1100 * DAY,
		votingClosesAt: 1200 * DAY,
	};

	it("takes the phase from the dates", () => {
		expect(electionPhase(dates, 900 * DAY)).toBe("upcoming");
		expect(electionPhase(dates, 1050 * DAY)).toBe("nominations");
		expect(electionPhase(dates, 1150 * DAY)).toBe("voting");
		expect(electionPhase(dates, 1250 * DAY)).toBe("closed");
	});

	it("counts only the phases that are running", () => {
		expect(electionInProgress("nominations")).toBe(true);
		expect(electionInProgress("voting")).toBe(true);
		expect(electionInProgress("upcoming")).toBe(false);
		expect(electionInProgress("closed")).toBe(false);
	});
});

describe("the mentor machine", () => {
	it("works out that a mentor is at capacity from the live pairings", () => {
		expect(mentorStatusOf({ status: "available", capacity: 4 }, 2)).toBe("available");
		expect(mentorStatusOf({ status: "available", capacity: 4 }, 4)).toBe("at_capacity");
		expect(mentorStatusOf({ status: "available", capacity: 4 }, 5)).toBe("at_capacity");
	});

	it("keeps an inactive mentor inactive whatever the pairings say", () => {
		expect(mentorStatusOf({ status: "inactive", capacity: 4 }, 0)).toBe("inactive");
		expect(mentorStatusOf({ status: "inactive", capacity: 4 }, 9)).toBe("inactive");
	});
});
