import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import { ConvexError } from "convex/values";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

const DAY = 86_400_000;

async function setup() {
	const t = convexTest({ schema, modules });
	const now = Date.now();

	const directorId = await t.run(async (ctx) =>
		ctx.db.insert("staff", {
			fullName: "Test Director",
			email: "director@test.ng",
			title: "Director",
			layer: "director",
			active: true,
		}),
	);
	const token = "token-director";
	await t.run(async (ctx) =>
		ctx.db.insert("sessions", {
			token,
			staffId: directorId,
			via: "test",
			createdAt: now,
			lastSeenAt: now,
			expiresAt: now + DAY,
		}),
	);

	const studentId = await t.run(async (ctx) =>
		ctx.db.insert("students", {
			studentNumber: "PAU/2025/0001",
			fullName: "Test Student",
			email: "student@test.ng",
			school: "School of Management and Social Sciences",
			programme: "Accounting",
			yearOfStudy: 2,
			cohort: "2025",
			enrolledAt: now,
			status: "active",
			residence: "on_campus",
			gender: "female",
			onFinancialAid: false,
			gpa: 3.1,
			avatarSeed: "TS",
		}),
	);

	const sourceId = await t.run(async (ctx) =>
		ctx.db.insert("dataSources", {
			name: "Test Source",
			provider: "manual",
			description: "A source for the tests",
			touchpoint: "student_affairs",
			defaultDomain: "wellbeing",
			status: "connected",
			config: {},
			fieldMapping: [],
			responseCount: 0,
			signalCount: 0,
			createdAt: now,
		}),
	);

	async function addResponse(
		fields: {
			status: "classified" | "needs_review" | "ignored";
			risk?: "wellbeing" | "academic" | "attendance" | "financial" | "residence" | "engagement";
			severity?: "low" | "medium" | "high" | "critical";
			detail?: string;
			studentNumber?: string;
		},
	) {
		return await t.run(async (ctx) =>
			ctx.db.insert("sourceResponses", {
				sourceId,
				externalId: `ext-${Math.random().toString(36).slice(2, 8)}`,
				submittedAt: now,
				answers: [{ question: "How are you?", answer: "Not well at all" }],
				domain: "wellbeing",
				risk: fields.risk,
				severity: fields.severity ?? "low",
				title: "A wellbeing answer",
				detail: fields.detail ?? "The answer says things are hard.",
				classification: {
					method: "keyword",
					confidence: 0.9,
					matchedTerms: ["hard"],
				},
				studentNumber: fields.studentNumber,
				status: fields.status,
				ingestedAt: now,
			}),
		);
	}

	return { t, token, directorId, studentId, sourceId, addResponse };
}

describe("a paused source stays paused", () => {
	it("ignores a webhook that arrives while it is paused", async () => {
		const { t, token, sourceId } = await setup();
		await t.mutation(api.dataSources.pauseSource, { token, sourceId });

		const result = await t.mutation(internal.ingest.ingestOne, {
			sourceId,
			trigger: "webhook",
			response: {
				externalId: "wh-1",
				submittedAt: Date.now(),
				answers: [{ question: "How are you?", answer: "Not well" }],
			},
		});

		expect(result.ignored).toBe(true);
		const source = await t.run(async (ctx) => ctx.db.get(sourceId));
		expect(source?.status).toBe("paused");
		const responses = await t.run(async (ctx) =>
			ctx.db.query("sourceResponses").collect(),
		);
		expect(responses.length).toBe(0);
	});

	it("refuses to start a sync while it is paused", async () => {
		const { t, token, sourceId } = await setup();
		await t.mutation(api.dataSources.pauseSource, { token, sourceId });

		await expect(
			t.mutation(internal.ingest.startRun, { sourceId, trigger: "manual" }),
		).rejects.toThrow(/paused/i);
	});

	it("is not woken by a sync that finishes", async () => {
		const { t, token, sourceId } = await setup();
		const runId = await t.mutation(internal.ingest.startRun, {
			sourceId,
			trigger: "manual",
		});
		await t.mutation(api.dataSources.pauseSource, { token, sourceId });
		await t.mutation(internal.ingest.finishRun, {
			runId,
			sourceId,
			status: "complete",
			fetched: 0,
			inserted: 0,
			skipped: 0,
			signals: 0,
			needsReview: 0,
		});

		const source = await t.run(async (ctx) => ctx.db.get(sourceId));
		expect(source?.status).toBe("paused");
	});

	it("comes back only when a person resumes it", async () => {
		const { t, token, sourceId } = await setup();
		await t.mutation(api.dataSources.pauseSource, { token, sourceId });
		await t.mutation(api.dataSources.resumeSource, { token, sourceId });

		const source = await t.run(async (ctx) => ctx.db.get(sourceId));
		expect(source?.status).toBe("connected");
	});

	it("cannot have its status written from the edit screen", async () => {
		const { t, token, sourceId } = await setup();

		await expect(
			t.mutation(api.dataSources.update, {
				token,
				sourceId,
				status: "error",
			} as never),
		).rejects.toThrow();
	});
});

describe("an answer that arrives through the webhook", () => {
	const answer = (externalId: string) => ({
		externalId,
		submittedAt: Date.now(),
		answers: [{ question: "How are you?", answer: "Fine" }],
	});

	it("does not end a sync that is still running", async () => {
		const { t, sourceId } = await setup();
		const runId = await t.mutation(internal.ingest.startRun, {
			sourceId,
			trigger: "manual",
		});

		await t.mutation(internal.ingest.ingestOne, {
			sourceId,
			trigger: "webhook",
			response: answer("wh-during-sync"),
		});
		expect(
			(await t.run(async (ctx) => ctx.db.get(sourceId)))?.status,
		).toBe("syncing");

		await t.mutation(internal.ingest.finishRun, {
			runId,
			sourceId,
			status: "error",
			fetched: 0,
			inserted: 0,
			skipped: 0,
			signals: 0,
			needsReview: 0,
			error: "Could not reach Microsoft.",
		});
		expect(
			(await t.run(async (ctx) => ctx.db.get(sourceId)))?.status,
		).toBe("error");
	});

	it("wakes a source that had gone quiet", async () => {
		const { t, sourceId } = await setup();
		await t.run(async (ctx) =>
			ctx.db.patch(sourceId, { status: "needs_attention" }),
		);

		await t.mutation(internal.ingest.ingestOne, {
			sourceId,
			trigger: "webhook",
			response: answer("wh-after-quiet"),
		});

		expect(
			(await t.run(async (ctx) => ctx.db.get(sourceId)))?.status,
		).toBe("connected");
	});
});

describe("a sync that never finishes", () => {
	it("is closed out and the source is told", async () => {
		const { t, sourceId } = await setup();
		const runId = await t.mutation(internal.ingest.startRun, {
			sourceId,
			trigger: "manual",
		});
		expect(
			(await t.run(async (ctx) => ctx.db.get(sourceId)))?.status,
		).toBe("syncing");

		await t.mutation(internal.ingest.timeoutRun, { runId, sourceId });

		const run = await t.run(async (ctx) => ctx.db.get(runId));
		expect(run?.status).toBe("timeout");
		expect(
			(await t.run(async (ctx) => ctx.db.get(sourceId)))?.status,
		).toBe("error");
	});

	it("is swept up by the hourly check", async () => {
		const { t, sourceId } = await setup();
		await t.run(async (ctx) =>
			ctx.db.insert("ingestionRuns", {
				sourceId,
				trigger: "manual",
				status: "running",
				startedAt: Date.now() - 60 * 60 * 1000,
				fetched: 0,
				inserted: 0,
				skipped: 0,
				signals: 0,
				needsReview: 0,
			}),
		);
		await t.run(async (ctx) =>
			ctx.db.patch(sourceId, { status: "syncing" }),
		);

		const result = await t.mutation(internal.housekeeping.sweepRuns, {});

		expect(result.closed).toBe(1);
		const runs = await t.run(async (ctx) =>
			ctx.db.query("ingestionRuns").collect(),
		);
		expect(runs[0].status).toBe("timeout");
		expect(
			(await t.run(async (ctx) => ctx.db.get(sourceId)))?.status,
		).toBe("error");
	});

	it("does not touch a run that has already finished", async () => {
		const { t, sourceId } = await setup();
		const runId = await t.mutation(internal.ingest.startRun, {
			sourceId,
			trigger: "manual",
		});
		await t.mutation(internal.ingest.finishRun, {
			runId,
			sourceId,
			status: "complete",
			fetched: 0,
			inserted: 0,
			skipped: 0,
			signals: 0,
			needsReview: 0,
		});

		await t.mutation(internal.ingest.timeoutRun, { runId, sourceId });

		const run = await t.run(async (ctx) => ctx.db.get(runId));
		expect(run?.status).toBe("complete");
	});
});

describe("a source that has gone quiet", () => {
	it("is marked as needing attention", async () => {
		const { t, sourceId } = await setup();
		await t.run(async (ctx) =>
			ctx.db.patch(sourceId, {
				createdAt: Date.now() - 10 * DAY,
				lastSyncedAt: Date.now() - 10 * DAY,
			}),
		);

		await t.mutation(internal.housekeeping.daily, {});

		const source = await t.run(async (ctx) => ctx.db.get(sourceId));
		expect(source?.status).toBe("needs_attention");
	});

	it("is left alone when it was only just set up", async () => {
		const { t, sourceId } = await setup();

		await t.mutation(internal.housekeeping.daily, {});

		const source = await t.run(async (ctx) => ctx.db.get(sourceId));
		expect(source?.status).toBe("connected");
	});
});

describe("placing a response on a student", () => {
	it("cannot be done twice", async () => {
		const { t, token, studentId, sourceId, addResponse } = await setup();
		const responseId = await addResponse({ status: "needs_review" });

		await t.mutation(api.dataSources.linkResponse, {
			token,
			responseId,
			studentId,
		});

		await expect(
			t.mutation(api.dataSources.linkResponse, {
				token,
				responseId,
				studentId,
			}),
		).rejects.toThrow(/already linked/i);

		const signals = await t.run(async (ctx) =>
			ctx.db.query("signals").collect(),
		);
		expect(signals.length).toBe(1);
		const source = await t.run(async (ctx) => ctx.db.get(sourceId));
		expect(source?.signalCount).toBe(1);
	});

	it("cannot be done on a response that already has a student", async () => {
		const { t, token, studentId, addResponse } = await setup();
		const responseId = await addResponse({ status: "classified" });

		await expect(
			t.mutation(api.dataSources.linkResponse, {
				token,
				responseId,
				studentId,
			}),
		).rejects.toThrow();
	});

	it("raises the concern that automatic intake would have raised", async () => {
		const { t, token, studentId, addResponse } = await setup();
		const responseId = await addResponse({
			status: "needs_review",
			risk: "wellbeing",
			severity: "high",
		});

		await t.mutation(api.dataSources.linkResponse, {
			token,
			responseId,
			studentId,
		});

		const alerts = await t.run(async (ctx) => ctx.db.query("alerts").collect());
		expect(alerts.length).toBe(1);
		expect(alerts[0].type).toBe("wellbeing");
		expect(alerts[0].status).toBe("open");

		const indicators = await t.run(async (ctx) =>
			ctx.db.query("riskIndicators").collect(),
		);
		expect(indicators.length).toBe(1);
		expect(indicators[0].active).toBe(true);

		const student = await t.run(async (ctx) => ctx.db.get(studentId));
		expect(student?.status).toBe("at_risk");
	});

	it("leaves a low answer without a concern", async () => {
		const { t, token, studentId, addResponse } = await setup();
		const responseId = await addResponse({
			status: "needs_review",
			risk: "wellbeing",
			severity: "low",
		});

		await t.mutation(api.dataSources.linkResponse, {
			token,
			responseId,
			studentId,
		});

		const alerts = await t.run(async (ctx) => ctx.db.query("alerts").collect());
		expect(alerts.length).toBe(0);
	});
});

describe("reclassifying a source", () => {
	it("keeps a response that a person placed on a student", async () => {
		const { t, token, studentId, sourceId, addResponse } = await setup();
		const responseId = await addResponse({ status: "needs_review" });
		await t.mutation(api.dataSources.linkResponse, {
			token,
			responseId,
			studentId,
		});

		await t.mutation(api.dataSources.reprocess, { token, sourceId });

		const response = await t.run(async (ctx) => ctx.db.get(responseId));
		expect(response?.status).toBe("classified");
		expect(response?.matchedStudentId).toBe(studentId);
	});

	it("keeps a response that was ignored out of the way", async () => {
		const { t, token, sourceId, addResponse } = await setup();
		const responseId = await addResponse({ status: "needs_review" });
		await t.mutation(api.dataSources.ignoreResponse, { token, responseId });

		await t.mutation(api.dataSources.reprocess, { token, sourceId });

		const response = await t.run(async (ctx) => ctx.db.get(responseId));
		expect(response?.status).toBe("ignored");
	});
});

describe("a serious answer", () => {
	async function issueSource(t: Awaited<ReturnType<typeof setup>>["t"]) {
		const alerts = await t.run(async (ctx) => ctx.db.query("alerts").collect());
		return alerts.map((alert) => ({ source: alert.source, severity: alert.severity }));
	}

	it("names its source on the issue when it arrives by webhook", async () => {
		const { t, sourceId } = await setup();
		await t.mutation(internal.ingest.ingestOne, {
			sourceId,
			trigger: "webhook",
			response: {
				externalId: "wh-serious",
				submittedAt: Date.now(),
				responderEmail: "student@test.ng",
				answers: [{ question: "How are you?", answer: "I have had a panic attack every night." }],
			},
		});
		expect(await issueSource(t)).toEqual([{ source: "Test Source", severity: "high" }]);
	});

	it("names its source on the issue when a person links it", async () => {
		const { t, token, studentId, addResponse } = await setup();
		const responseId = await addResponse({ status: "needs_review", risk: "wellbeing", severity: "high" });
		await t.mutation(api.dataSources.linkResponse, { token, responseId, studentId });
		expect(await issueSource(t)).toEqual([{ source: "Test Source", severity: "high" }]);
	});
});

describe("a sync", () => {
	it("tells the person why it failed and closes the run", async () => {
		const { t, token, sourceId } = await setup();
		const failure = await t
			.action(api.forms.sync, { token, sourceId })
			.catch((error: unknown) => error);
		expect(failure).toBeInstanceOf(ConvexError);
		expect((failure as ConvexError<string>).data).toBe(
			"This source has no form chosen yet. Pick a Microsoft Form first.",
		);
		const runs = await t.run(async (ctx) => ctx.db.query("ingestionRuns").collect());
		expect(runs.map((run) => run.status)).toEqual(["error"]);
		expect((await t.run(async (ctx) => ctx.db.get(sourceId)))?.status).toBe("error");
	});

	it("counts what a demo form brought in", async () => {
		const { t, token } = await setup();
		const sourceId = await t.action(api.forms.connectDemo, {
			token,
			templateKey: "wellbeing-pulse",
			count: 12,
			seed: 7,
		});
		const runs = await t.run(async (ctx) => ctx.db.query("ingestionRuns").collect());
		const run = runs.find((each) => each.sourceId === sourceId);
		expect(run).toMatchObject({ status: "complete", fetched: 12 });
		expect((run?.inserted ?? 0) + (run?.skipped ?? 0)).toBe(12);
	});
});
