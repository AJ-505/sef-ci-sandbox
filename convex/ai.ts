import { OpenRouter } from '@openrouter/sdk';
import { v } from 'convex/values';
import { internal } from './_generated/api';
import { action, internalAction, internalQuery } from './_generated/server';

const DEFAULT_MODEL = 'openai/gpt-4o-mini';
const TEMPERATURE = 0.3;
const DIGEST_TOKENS = 300;
const SUMMARY_TOKENS = 300;
const REPORT_TOKENS = 600;
const DAY = 86_400_000;
const OVERDUE_AFTER = 7 * DAY;

const PLAIN_LANGUAGE =
	'You write for non-technical university staff. Use plain everyday words. ' +
	'Never use the words signals, ingestion, pipeline, touchpoint, or any acronym. ' +
	'Write short sentences with the verb first. Name offices by what they do.';

type ChatResponse = Awaited<ReturnType<OpenRouter['chat']['send']>>;

export type DigestSnapshot = {
	openTotal: number;
	openBySeverity: {
		low: number;
		medium: number;
		high: number;
		critical: number;
	};
	newNoticed7d: number;
	overdue: number;
};

export type IssueContext = {
	type: string;
	severity: string;
	status: string;
	assignedUnit: string;
	summary: string;
	createdAt: number;
	student: {
		fullName: string;
		studentNumber: string;
		school: string;
		programme: string;
		yearOfStudy: number;
		status: string;
	} | null;
	trail: Array<{
		title: string;
		detail: string;
		source: string;
		severity: string;
		occurredAt: number;
	}>;
	openWork: Array<{ title: string; status: string; unit: string }>;
} | null;

export type ReportContext = {
	periodStart: number;
	periodEnd: number;
	opened: number;
	bySeverity: { low: number; medium: number; high: number; critical: number };
	resolved: number;
	openAtEnd: number;
	noticed: number;
	topAreas: Array<{ area: string; count: number }>;
};

export type DigestResult = { text: string; generatedAt: number; model: string };
export type IssueSummaryResult = {
	text: string;
	suggestedLayer: 0 | 1 | 2;
	model: string;
};
export type ReportDraftResult = { markdown: string; model: string };

function requireApiKey(): string {
	const apiKey = process.env.OPENROUTER_API_KEY;
	if (!apiKey) {
		throw new Error(
			'OPENROUTER_API_KEY is not set. Run: npx convex env set OPENROUTER_API_KEY your-key',
		);
	}
	return apiKey;
}

function extractText(response: ChatResponse): string | null {
	const choices = (
		response as { choices?: Array<{ message?: { content?: unknown } }> }
	).choices;
	const content = choices?.[0]?.message?.content;
	if (typeof content === 'string') return content;
	if (Array.isArray(content)) {
		const parts: Array<string> = [];
		for (const part of content) {
			if (
				typeof part === 'object' &&
				part !== null &&
				'text' in part &&
				typeof part.text === 'string'
			) {
				parts.push(part.text);
			}
		}
		const joined = parts.join('');
		return joined.length > 0 ? joined : null;
	}
	return null;
}

function unavailable(): Error {
	return new Error(
		'The writing helper is unavailable right now. Please try again in a little while.',
	);
}

async function chatComplete(input: {
	apiKey: string;
	model: string;
	system: string;
	user: string;
	maxTokens: number;
}): Promise<string> {
	let response: ChatResponse;
	try {
		const client = new OpenRouter({ apiKey: input.apiKey });
		response = await client.chat.send({
			chatRequest: {
				model: input.model,
				messages: [
					{ role: 'system', content: input.system },
					{ role: 'user', content: input.user },
				],
				temperature: TEMPERATURE,
				maxTokens: input.maxTokens,
				stream: false,
			},
		});
	} catch {
		throw unavailable();
	}
	const content = extractText(response);
	if (content === null || content.trim().length === 0) throw unavailable();
	return content.trim();
}

function toDay(timestamp: number): string {
	return new Date(timestamp).toISOString().slice(0, 10);
}

function parseLayer(text: string, fallback: 0 | 1 | 2): 0 | 1 | 2 {
	const match = /SUGGESTED_LAYER:\s*([012])/.exec(text);
	if (match?.[1] === '0') return 0;
	if (match?.[1] === '1') return 1;
	if (match?.[1] === '2') return 2;
	return fallback;
}

function stripLayerLine(text: string): string {
	return text.replace(/^\s*SUGGESTED_LAYER:\s*[012]\s*$/m, '').trim();
}

function fallbackLayer(severity: string): 0 | 1 | 2 {
	if (severity === 'critical') return 2;
	if (severity === 'high') return 1;
	return 0;
}

export const digestSnapshot = internalQuery({
	args: {},
	handler: async (ctx): Promise<DigestSnapshot> => {
		const now = Date.now();
		const weekAgo = now - OVERDUE_AFTER;
		const alerts = await ctx.db.query('alerts').collect();
		const open = alerts.filter((alert) => alert.status !== 'resolved');
		const openBySeverity = { low: 0, medium: 0, high: 0, critical: 0 };
		for (const alert of open) openBySeverity[alert.severity] += 1;
		const recent = await ctx.db
			.query('signals')
			.withIndex('by_occurred_at', (q) => q.gte('occurredAt', weekAgo))
			.collect();
		const overdue = open.filter((alert) => alert.createdAt < weekAgo).length;
		return {
			openTotal: open.length,
			openBySeverity,
			newNoticed7d: recent.length,
			overdue,
		};
	},
});

export const issueContext = internalQuery({
	args: { alertId: v.id('alerts') },
	handler: async (ctx, args): Promise<IssueContext> => {
		const alert = await ctx.db.get(args.alertId);
		if (!alert) return null;
		const student = await ctx.db.get(alert.studentId);
		const trailDocs = await ctx.db
			.query('signals')
			.withIndex('by_student_occurred', (q) =>
				q.eq('studentId', alert.studentId),
			)
			.order('desc')
			.take(8);
		const workDocs = await ctx.db
			.query('supportActions')
			.withIndex('by_alert', (q) => q.eq('alertId', args.alertId))
			.collect();
		return {
			type: alert.type,
			severity: alert.severity,
			status: alert.status,
			assignedUnit: alert.assignedUnit,
			summary: alert.summary,
			createdAt: alert.createdAt,
			student: student
				? {
						fullName: student.fullName,
						studentNumber: student.studentNumber,
						school: student.school,
						programme: student.programme,
						yearOfStudy: student.yearOfStudy,
						status: student.status,
					}
				: null,
			trail: trailDocs.map((signal) => ({
				title: signal.title,
				detail: signal.detail,
				source: signal.source,
				severity: signal.severity,
				occurredAt: signal.occurredAt,
			})),
			openWork: workDocs
				.filter((work) => work.status !== 'completed')
				.map((work) => ({
					title: work.title,
					status: work.status,
					unit: work.unit,
				})),
		};
	},
});

export const reportContext = internalQuery({
	args: { periodStart: v.number(), periodEnd: v.number() },
	handler: async (ctx, args): Promise<ReportContext> => {
		const openedDocs = await ctx.db
			.query('alerts')
			.withIndex('by_created_at', (q) =>
				q.gte('createdAt', args.periodStart).lte('createdAt', args.periodEnd),
			)
			.collect();
		const bySeverity = { low: 0, medium: 0, high: 0, critical: 0 };
		for (const alert of openedDocs) bySeverity[alert.severity] += 1;
		const resolved = openedDocs.filter(
			(alert) => alert.status === 'resolved',
		).length;
		const allAlerts = await ctx.db.query('alerts').collect();
		const openAtEnd = allAlerts.filter(
			(alert) =>
				alert.status !== 'resolved' && alert.createdAt <= args.periodEnd,
		).length;
		const noticedDocs = await ctx.db
			.query('signals')
			.withIndex('by_occurred_at', (q) =>
				q.gte('occurredAt', args.periodStart).lte('occurredAt', args.periodEnd),
			)
			.collect();
		const areaCounts = new Map<string, number>();
		for (const signal of noticedDocs)
			areaCounts.set(signal.domain, (areaCounts.get(signal.domain) ?? 0) + 1);
		const topAreas = [...areaCounts.entries()]
			.map(([area, count]) => ({ area, count }))
			.sort((a, b) => b.count - a.count)
			.slice(0, 5);
		return {
			periodStart: args.periodStart,
			periodEnd: args.periodEnd,
			opened: openedDocs.length,
			bySeverity,
			resolved,
			openAtEnd,
			noticed: noticedDocs.length,
			topAreas,
		};
	},
});

export const digest = internalAction({
	args: { model: v.optional(v.string()) },
	handler: async (ctx, args): Promise<DigestResult> => {
		const apiKey = requireApiKey();
		const snapshot: DigestSnapshot = await ctx.runQuery(
			internal.ai.digestSnapshot,
			{},
		);
		const model = args.model ?? DEFAULT_MODEL;
		const user =
			`Today across the university: ${snapshot.openTotal} open issues ` +
			`(${snapshot.openBySeverity.critical} critical, ${snapshot.openBySeverity.high} high, ` +
			`${snapshot.openBySeverity.medium} medium, ${snapshot.openBySeverity.low} low). ` +
			`${snapshot.newNoticed7d} new things were noticed in the last 7 days. ` +
			`${snapshot.overdue} issues have waited longer than a week. ` +
			`Write at most 5 short sentences telling the director what matters today and where to look first.`;
		const text = await chatComplete({
			apiKey,
			model,
			system: `${PLAIN_LANGUAGE} This is the morning digest on the dashboard.`,
			user,
			maxTokens: DIGEST_TOKENS,
		});
		return { text, generatedAt: Date.now(), model };
	},
});

export const summarizeIssue = internalAction({
	args: { alertId: v.id('alerts'), model: v.optional(v.string()) },
	handler: async (ctx, args): Promise<IssueSummaryResult> => {
		const apiKey = requireApiKey();
		const context: IssueContext = await ctx.runQuery(internal.ai.issueContext, {
			alertId: args.alertId,
		});
		if (!context)
			throw new Error(
				'That issue could not be found. It may have been closed or removed.',
			);
		const model = args.model ?? DEFAULT_MODEL;
		const studentLine = context.student
			? `${context.student.fullName} (${context.student.studentNumber}), ${context.student.programme}, year ${context.student.yearOfStudy}, ${context.student.school}.`
			: 'The student record is missing.';
		const trailLines = context.trail.map(
			(entry) =>
				`- ${toDay(entry.occurredAt)}: ${entry.title}. ${entry.detail} [${entry.severity}]`,
		);
		const workLines = context.openWork.map(
			(work) => `- ${work.title} (${work.status}, ${work.unit})`,
		);
		const user =
			`Issue: ${context.summary}. Kind: ${context.type}. How serious: ${context.severity}. State: ${context.status}. ` +
			`Currently with: ${context.assignedUnit}. Open since ${toDay(context.createdAt)}.\n` +
			`Student: ${studentLine}\n` +
			`What happened so far:\n${trailLines.length > 0 ? trailLines.join('\n') : '- Nothing else recorded.'}\n` +
			`Work already open:\n${workLines.length > 0 ? workLines.join('\n') : '- None.'}\n` +
			`Write one plain paragraph: what happened, how serious it is, and who should own it. ` +
			`Then on its own last line write exactly SUGGESTED_LAYER: N where N is 0 for the frontline officer, ` +
			`1 for the director's office, or 2 for top administration.`;
		const raw = await chatComplete({
			apiKey,
			model,
			system: `${PLAIN_LANGUAGE} This summary sits at the top of a single issue page.`,
			user,
			maxTokens: SUMMARY_TOKENS,
		});
		return {
			text: stripLayerLine(raw),
			suggestedLayer: parseLayer(raw, fallbackLayer(context.severity)),
			model,
		};
	},
});

export const draftReport = internalAction({
	args: {
		periodStart: v.number(),
		periodEnd: v.number(),
		model: v.optional(v.string()),
	},
	handler: async (ctx, args): Promise<ReportDraftResult> => {
		const apiKey = requireApiKey();
		if (args.periodEnd <= args.periodStart) {
			throw new Error(
				'The report period is not valid. Pick an end date after the start date.',
			);
		}
		const context: ReportContext = await ctx.runQuery(
			internal.ai.reportContext,
			{
				periodStart: args.periodStart,
				periodEnd: args.periodEnd,
			},
		);
		const model = args.model ?? DEFAULT_MODEL;
		const areaLines = context.topAreas.map(
			(entry) => `- ${entry.area}: ${entry.count}`,
		);
		const user =
			`Draft a report for the administration covering ${toDay(context.periodStart)} to ${toDay(context.periodEnd)}.\n` +
			`Numbers for the period: ${context.opened} issues opened ` +
			`(${context.bySeverity.critical} critical, ${context.bySeverity.high} high, ` +
			`${context.bySeverity.medium} medium, ${context.bySeverity.low} low), ` +
			`${context.resolved} resolved, ${context.openAtEnd} still open at the end, ` +
			`${context.noticed} new things noticed.\n` +
			`Areas that came up most:\n${areaLines.length > 0 ? areaLines.join('\n') : '- Nothing recorded.'}\n` +
			`Write a markdown draft with short sections: what happened in this period, what improved, ` +
			`what still needs attention, and what decision is needed at the top. Include the numbers.`;
		const markdown = await chatComplete({
			apiKey,
			model,
			system: `${PLAIN_LANGUAGE} This draft goes into a monthly report that is downloaded as a PDF.`,
			user,
			maxTokens: REPORT_TOKENS,
		});
		return { markdown, model };
	},
});

export const getDigest = action({
	args: { model: v.optional(v.string()) },
	handler: async (ctx, args): Promise<DigestResult> => {
		const forwarded = args.model === undefined ? {} : { model: args.model };
		return await ctx.runAction(internal.ai.digest, forwarded);
	},
});

export const getIssueSummary = action({
	args: { alertId: v.id('alerts'), model: v.optional(v.string()) },
	handler: async (ctx, args): Promise<IssueSummaryResult> => {
		const forwarded =
			args.model === undefined ? { alertId: args.alertId } : args;
		return await ctx.runAction(internal.ai.summarizeIssue, forwarded);
	},
});

export const getReportDraft = action({
	args: {
		periodStart: v.number(),
		periodEnd: v.number(),
		model: v.optional(v.string()),
	},
	handler: async (ctx, args): Promise<ReportDraftResult> => {
		const forwarded =
			args.model === undefined
				? { periodStart: args.periodStart, periodEnd: args.periodEnd }
				: {
						periodStart: args.periodStart,
						periodEnd: args.periodEnd,
						model: args.model,
					};
		return await ctx.runAction(internal.ai.draftReport, forwarded);
	},
});
