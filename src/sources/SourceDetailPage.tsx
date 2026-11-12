import { inferField } from "@convex/classification";
import type {
	MappedField,
	SignalDomain,
	SourceProvider,
} from "@convex/constants";
import {
	DOMAIN_LABELS,
	MAPPED_FIELD_LABELS,
	RESPONSE_STATUS_LABELS,
	SOURCE_PROVIDER_LABELS,
	SOURCE_STATUS_LABELS,
	TOUCHPOINT_LABELS,
} from "@convex/constants";
import { useConvexAction, useConvexMutation } from "@convex-dev/react-query";
import {
	ArrowLeft,
	ArrowsClockwise,
	CheckCircle,
	Copy,
	EyeSlash,
	LinkSimple,
	MagnifyingGlass,
	Warning,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { MetricCard } from "@/design-system/metrics";
import {
	Badge,
	Button,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
	RiskBadge,
} from "@/design-system/ui";
import { errorText } from "@/lib/errors";
import { formatCompact, formatPercent, relativeTime } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { DOMAIN_COLOR_VAR } from "@/lib/risk";
import { useActor } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";

interface RecentResponse {
	_id: string;
	externalId: string;
	submittedAt: number;
	responderName: string | null;
	responderEmail: string | null;
	studentNumber: string | null;
	matchedStudentId: string | null;
	matchedStudentName: string | null;
	domain: SignalDomain;
	severity: "low" | "medium" | "high" | "critical";
	risk: string | null;
	title: string;
	detail: string;
	status: "classified" | "needs_review" | "ignored";
	method: string;
	ruleName: string | null;
	matchedTerms: string[];
	answers: Array<{ question: string; answer: string }>;
}

const CONFIG_LABELS: Record<string, string> = {
	tenantId: "Directory id",
	clientId: "Application id",
	ownerId: "Forms owner",
	formId: "Form id",
	formTitle: "Form name",
	secretRef: "Secret variable",
	apiBaseUrl: "Forms API address",
	tokenUrl: "Sign in address",
};

interface SourceDetail {
	source: {
		_id: string;
		name: string;
		provider: SourceProvider;
		description: string;
		touchpoint: keyof typeof TOUCHPOINT_LABELS;
		defaultDomain: SignalDomain;
		status: keyof typeof SOURCE_STATUS_LABELS;
		config: Record<string, string | undefined>;
		lastSyncedAt?: number;
		lastError?: string;
	};
	stats: {
		responses: number;
		domain: Record<string, number>;
		severity: Record<string, number>;
		needsReview: number;
		unmatched: number;
		negative: number;
	};
	runs: Array<{
		_id: string;
		trigger: string;
		status: string;
		startedAt: number;
		fetched: number;
		inserted: number;
		signals: number;
		skipped: number;
		error?: string;
	}>;
	recent: RecentResponse[];
}

export function SourceDetailPage() {
	const { sourceId } = useParams({ from: "/sources/$sourceId" });
	const { data } = useSuspenseQuery(
		convexQuery(api.dataSources.detail, { sourceId: sourceId as never }),
	);
	const detail = data as SourceDetail | null;

	if (!detail) {
		return (
			<>
				<PageHeader title="Source unavailable" />
				<PageBody>
					<EmptyState
						title="This source no longer exists"
						description="It may have been removed."
					/>
				</PageBody>
			</>
		);
	}

	const { source, stats, recent, runs } = detail;
	const lastRun = runs[0];
	const needsReview = recent.filter((row) => row.status === "needs_review");
	const matched = stats.responses - stats.unmatched;

	return (
		<>
			<PageHeader
				title={source.name}
				description={source.description}
				actions={<SourceActions source={source} />}
			/>
			<PageBody className="flex flex-col gap-5">
				<Link
					to="/sources"
					className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
				>
					<ArrowLeft size={14} />
					All data sources
				</Link>

				<div className="flex flex-wrap items-center gap-2">
					<Badge tone="outline">
						{SOURCE_PROVIDER_LABELS[source.provider]}
					</Badge>
					<Badge tone="neutral">{TOUCHPOINT_LABELS[source.touchpoint]}</Badge>
					<Badge tone={source.status === "connected" ? "accent" : "neutral"}>
						{SOURCE_STATUS_LABELS[source.status]}
					</Badge>
					<span className="text-[11px] text-muted">
						{source.lastSyncedAt
							? `Last sync ${relativeTime(source.lastSyncedAt)}`
							: "Never synced"}
					</span>
				</div>

				{source.lastError ? (
					<div className="flex items-start gap-2 rounded-panel border border-risk-high/30 bg-risk-high-soft px-4 py-3 text-sm text-risk-high">
						<Warning size={17} weight="fill" className="mt-0.5 shrink-0" />
						<span>{source.lastError}</span>
					</div>
				) : null}

				{lastRun ? (
					<p className="text-[11px] text-faint">
						Last update {relativeTime(lastRun.startedAt)} · {lastRun.trigger} ·
						received {lastRun.fetched ?? 0} · saved {lastRun.inserted} · skipped{" "}
						{lastRun.skipped} · records {lastRun.signals}
					</p>
				) : null}

				<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
					<MetricCard
						label="Responses"
						value={formatCompact(stats.responses)}
						caption="Raw answers received"
					/>
					<MetricCard
						label="Matched to students"
						value={formatCompact(matched)}
						caption={`${formatCompact(stats.unmatched)} unmatched`}
						tone="accent"
					/>
					<MetricCard
						label="Flagged high or critical"
						value={formatCompact(stats.negative)}
						caption="Concerns passed on"
						tone="danger"
					/>
					<MetricCard
						label="Needs review"
						value={formatCompact(stats.needsReview)}
						caption="In the review queue"
						tone={stats.needsReview > 0 ? "warn" : "default"}
					/>
				</div>

				<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
					<DomainBreakdown stats={stats} />
					<SeverityBreakdown stats={stats} />
				</div>

				<ConnectionPanel source={source} recent={recent} />

				{source.provider === "power_automate" && source.config.webhookSecret ? (
					<WebhookPanel source={source} />
				) : null}

				{needsReview.length > 0 ? (
					<ReviewQueue responses={needsReview} />
				) : null}

				<ResponsesTable responses={recent} />
			</PageBody>
		</>
	);
}

function SourceActions({ source }: { source: SourceDetail["source"] }) {
	const { token } = useActor();
	const sync = useMutation({ mutationFn: useConvexAction(api.forms.sync) });
	const reprocess = useMutation({
		mutationFn: useConvexMutation(api.dataSources.reprocess),
	});
	const pause = useMutation({
		mutationFn: useConvexMutation(api.dataSources.pauseSource),
	});
	const resume = useMutation({
		mutationFn: useConvexMutation(api.dataSources.resumeSource),
	});
	const paused = source.status === "paused";

	return (
		<div className="flex items-center gap-2">
			<Button
				disabled={pause.isPending || resume.isPending}
				onClick={() =>
					(paused ? resume : pause).mutate({
						token,
						sourceId: source._id as never,
					})
				}
			>
				{paused ? <CheckCircle size={14} /> : <EyeSlash size={14} />}
				{paused ? "Resume" : "Pause"}
			</Button>
			<Button
				onClick={() =>
					reprocess.mutate({ token, sourceId: source._id as never })
				}
				disabled={reprocess.isPending}
			>
				<ArrowsClockwise size={14} />
				{reprocess.isPending ? "Reclassifying" : "Reclassify"}
			</Button>
			<Button
				variant="primary"
				onClick={() => sync.mutate({ token, sourceId: source._id as never })}
				disabled={sync.isPending || paused}
				title={
					paused
						? "Resume this source before syncing it"
						: "Sync this source now"
				}
			>
				<ArrowsClockwise size={14} />
				{sync.isPending ? "Syncing" : "Sync now"}
			</Button>
			{sync.error || pause.error || resume.error ? (
				<span className="text-xs text-risk-critical">
					{errorText(sync.error ?? pause.error ?? resume.error)}
				</span>
			) : null}
		</div>
	);
}

function DomainBreakdown({ stats }: { stats: SourceDetail["stats"] }) {
	const total = Math.max(stats.responses, 1);
	const entries = (Object.keys(DOMAIN_LABELS) as SignalDomain[])
		.map((domain) => ({ domain, count: stats.domain[domain] ?? 0 }))
		.sort((a, b) => b.count - a.count);
	return (
		<Panel>
			<PanelHeader title="What came up" description="Sorted by area for you" />
			<PanelBody className="flex flex-col gap-2.5 pt-1">
				{entries.map(({ domain, count }) => (
					<div key={domain} className="flex items-center gap-3">
						<span className="w-24 shrink-0 text-xs text-ink-soft">
							{DOMAIN_LABELS[domain]}
						</span>
						<span className="h-2 flex-1 overflow-hidden rounded-full bg-panel-muted">
							<span
								className="block h-full rounded-full"
								style={{
									width: `${(count / total) * 100}%`,
									background: DOMAIN_COLOR_VAR[domain],
								}}
							/>
						</span>
						<span className="numeric w-8 shrink-0 text-right text-xs text-muted">
							{count}
						</span>
					</div>
				))}
			</PanelBody>
		</Panel>
	);
}

function SeverityBreakdown({ stats }: { stats: SourceDetail["stats"] }) {
	const levels = ["low", "medium", "high", "critical"] as const;
	const total = Math.max(stats.responses, 1);
	return (
		<Panel>
			<PanelHeader
				title="How urgent"
				description="How urgent the responses are"
			/>
			<PanelBody className="flex flex-col gap-2.5 pt-1">
				{levels.map((level) => {
					const count = stats.severity[level] ?? 0;
					return (
						<div key={level} className="flex items-center gap-3">
							<span className="w-24 shrink-0">
								<RiskBadge level={level} />
							</span>
							<span className="h-2 flex-1 overflow-hidden rounded-full bg-panel-muted">
								<span
									className="block h-full rounded-full"
									style={{
										width: `${(count / total) * 100}%`,
										background: `var(--risk-${level})`,
									}}
								/>
							</span>
							<span className="numeric w-8 shrink-0 text-right text-xs text-muted">
								{count}
							</span>
						</div>
					);
				})}
				<p className="pt-1 text-[11px] text-muted">
					{formatPercent(stats.negative / total)} of responses are high or
					critical.
				</p>
			</PanelBody>
		</Panel>
	);
}

function ConnectionPanel({
	source,
	recent,
}: {
	source: SourceDetail["source"];
	recent: RecentResponse[];
}) {
	const { data: office } = useQuery(
		convexQuery(api.forms.officeConnection, {}),
	);
	const questions = new Map<string, MappedField>();
	for (const response of recent) {
		for (const answer of response.answers) {
			if (!questions.has(answer.question))
				questions.set(answer.question, inferField(answer.question));
		}
	}
	const configEntries = Object.entries(source.config)
		.filter(
			([key, value]) =>
				Boolean(value) && key !== "ownerType" && key !== "webhookSecret",
		)
		.map(([key, value]) => [CONFIG_LABELS[key] ?? key, value] as const);

	return (
		<Panel>
			<PanelHeader
				title="Connection and question mapping"
				description="Which questions we read, and what each answer means"
			/>
			<PanelBody className="grid grid-cols-1 gap-4 pt-1 md:grid-cols-2">
				<div className="flex flex-col gap-1.5">
					<p className="text-[11px] font-medium tracking-wide text-muted uppercase">
						Connection
					</p>
					{configEntries.length === 0 ? (
						<p className="text-xs text-muted">
							No connection details. Responses arrive through a webhook or
							upload.
						</p>
					) : (
						configEntries.map(([key, value]) => (
							<div
								key={key}
								className="flex items-center justify-between gap-3 text-xs"
							>
								<span className="text-muted">{key}</span>
								<span className="truncate font-medium text-ink-soft">
									{value}
								</span>
							</div>
						))
					)}
					{source.provider === "microsoft_forms" && !source.config.tenantId ? (
						<p className="text-[11px] text-muted">
							Read through the office Microsoft 365 connection
							{office?.configured && office.ownerLabel
								? ` (${office.ownerLabel})`
								: ""}
							. The client secret stays in the deployment environment.
						</p>
					) : null}
				</div>
				<div className="flex flex-col gap-1.5">
					<p className="text-[11px] font-medium tracking-wide text-muted uppercase">
						Discovered questions
					</p>
					{[...questions.entries()].slice(0, 10).map(([question, field]) => (
						<div
							key={question}
							className="flex items-center justify-between gap-3 text-xs"
						>
							<span className="truncate text-ink-soft">{question}</span>
							<Badge tone={field === "ignore" ? "neutral" : "accent"}>
								{MAPPED_FIELD_LABELS[field]}
							</Badge>
						</div>
					))}
				</div>
			</PanelBody>
		</Panel>
	);
}

function WebhookPanel({ source }: { source: SourceDetail["source"] }) {
	const [copied, setCopied] = useState<string | null>(null);
	const siteUrl =
		(import.meta.env.VITE_CONVEX_SITE_URL as string | undefined) ?? "";
	const webhookUrl = `${siteUrl}/ingest/ms-forms?source=${source._id}`;
	const secret = source.config.webhookSecret ?? "";
	const example = JSON.stringify(
		{
			responseId: "response-0001",
			submittedDate: "2026-10-08T09:00:00Z",
			answers: {
				"Student number": "PAU/2025/0064",
				"Reason for visit": "I need help with school fees",
			},
		},
		null,
		2,
	);

	async function copy(value: string, key: string) {
		try {
			await navigator.clipboard.writeText(value);
			setCopied(key);
			setTimeout(() => setCopied(null), 1500);
		} catch {
			setCopied(null);
		}
	}

	return (
		<Panel>
			<PanelHeader
				title="Webhook"
				description="Point a Power Automate HTTP action at this URL, and send the secret as a header"
			/>
			<PanelBody className="flex flex-col gap-3 pt-1">
				<div className="flex flex-col gap-1.5 rounded-md border border-border bg-panel-muted p-3">
					<p className="text-[11px] font-medium tracking-wide text-muted uppercase">
						POST URL
					</p>
					<code className="break-all text-xs text-ink-soft">{webhookUrl}</code>
					<Button className="w-fit" onClick={() => copy(webhookUrl, "url")}>
						<Copy size={14} />
						{copied === "url" ? "Copied" : "Copy URL"}
					</Button>
				</div>
				<div className="flex flex-col gap-1.5 rounded-md border border-border bg-panel-muted p-3">
					<p className="text-[11px] font-medium tracking-wide text-muted uppercase">
						Header to add
					</p>
					<code className="break-all text-xs text-ink-soft">
						x-webhook-secret: {secret || "(this source has no secret)"}
					</code>
					{secret ? (
						<Button className="w-fit" onClick={() => copy(secret, "secret")}>
							<Copy size={14} />
							{copied === "secret" ? "Copied" : "Copy the secret"}
						</Button>
					) : null}
					<p className="text-[11px] text-muted">
						The secret stays out of the URL on purpose. A URL is written to
						every server log it passes and gets pasted into chat.
					</p>
				</div>
				<div className="flex flex-col gap-1.5">
					<p className="text-[11px] font-medium tracking-wide text-muted uppercase">
						Example body
					</p>
					<pre className="overflow-x-auto rounded-md border border-border bg-panel-muted p-3 text-[11px] text-ink-soft">
						{example}
					</pre>
				</div>
			</PanelBody>
		</Panel>
	);
}

function ReviewQueue({ responses }: { responses: RecentResponse[] }) {
	return (
		<Panel>
			<PanelHeader
				title="Waiting for a person"
				description="Responses we could not place. Link each one to a student to record it."
			/>
			<PanelBody className="flex flex-col gap-3 pt-1">
				{responses.map((response) => (
					<ReviewRow key={response._id} response={response} />
				))}
			</PanelBody>
		</Panel>
	);
}

function ReviewRow({ response }: { response: RecentResponse }) {
	const { token } = useActor();
	const link = useMutation({
		mutationFn: useConvexMutation(api.dataSources.linkResponse),
	});
	const ignore = useMutation({
		mutationFn: useConvexMutation(api.dataSources.ignoreResponse),
	});
	const [search, setSearch] = useState(response.studentNumber ?? "");
	const [open, setOpen] = useState(false);
	const { data: matches } = useQuery({
		...convexQuery(api.dataSources.studentSearch, { search }),
		enabled: open && search.trim().length >= 2,
	});

	return (
		<div className="flex flex-col gap-3 rounded-md border border-border p-3 lg:flex-row lg:items-start lg:justify-between">
			<div className="min-w-0 flex-1">
				<div className="flex flex-wrap items-center gap-2">
					<RiskBadge level={response.severity} />
					<Badge tone="outline">{DOMAIN_LABELS[response.domain]}</Badge>
					<span className="text-[11px] text-faint">
						{relativeTime(response.submittedAt)}
					</span>
				</div>
				<p className="mt-1.5 text-sm font-medium text-ink">{response.title}</p>
				<p className="text-xs text-muted">{response.detail}</p>
				<p className="mt-1 text-[11px] text-faint">
					{response.responderName ?? "Anonymous"} · number on form:{" "}
					{response.studentNumber ?? "not provided"}
				</p>
			</div>
			<div className="flex w-full flex-col gap-2 lg:w-72">
				<div className="relative">
					<MagnifyingGlass
						size={14}
						className="absolute top-1/2 left-2.5 -translate-y-1/2 text-faint"
					/>
					<input
						value={search}
						onFocus={() => setOpen(true)}
						onChange={(event) => {
							setSearch(event.target.value);
							setOpen(true);
						}}
						placeholder="Search student by name or number"
						className="h-8 w-full rounded-md border border-border bg-panel pr-2 pl-8 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
					/>
				</div>
				{open && matches && matches.length > 0 ? (
					<div className="flex flex-col gap-1 rounded-md border border-border bg-panel p-1.5">
						{matches.map((student) => (
							<button
								key={student._id}
								type="button"
								onClick={() =>
									link.mutate({
										token,
										responseId: response._id as never,
										studentId: student._id as never,
									})
								}
								className="flex items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-panel-muted"
							>
								<LinkSimple size={13} className="text-accent" />
								<span className="font-medium text-ink">{student.fullName}</span>
								<span className="numeric text-muted">
									{student.studentNumber}
								</span>
							</button>
						))}
					</div>
				) : null}
				<div className="flex justify-end">
					<Button
						variant="ghost"
						onClick={() =>
							ignore.mutate({ token, responseId: response._id as never })
						}
					>
						<EyeSlash size={13} />
						Ignore
					</Button>
				</div>
			</div>
		</div>
	);
}

function ResponsesTable({ responses }: { responses: RecentResponse[] }) {
	return (
		<Panel>
			<PanelHeader
				title="Responses received"
				description="Newest first, with the area we gave each one"
			/>
			<div className="overflow-x-auto">
				<table className="w-full min-w-[900px] border-collapse text-sm">
					<thead>
						<tr className="border-b border-border text-left text-[11px] tracking-wide text-muted uppercase">
							<th className="px-4 py-2.5 font-medium">Submitted</th>
							<th className="px-4 py-2.5 font-medium">Respondent</th>
							<th className="px-4 py-2.5 font-medium">Category</th>
							<th className="px-4 py-2.5 font-medium">Why</th>
							<th className="px-4 py-2.5 font-medium">Student</th>
							<th className="px-4 py-2.5 font-medium">Status</th>
						</tr>
					</thead>
					<tbody>
						{responses.map((response) => (
							<tr
								key={response._id}
								className="border-b border-border align-top last:border-0 hover:bg-panel-muted"
							>
								<td className="px-4 py-2.5 text-xs whitespace-nowrap text-muted">
									{relativeTime(response.submittedAt)}
								</td>
								<td className="px-4 py-2.5">
									<p className="text-xs font-medium text-ink">
										{response.responderName ?? "Anonymous"}
									</p>
									<p className="text-[11px] text-faint">
										{response.studentNumber ??
											response.responderEmail ??
											"no identifier"}
									</p>
								</td>
								<td className="px-4 py-2.5">
									<div className="flex flex-col gap-1">
										<span className="flex items-center gap-1.5">
											<RiskBadge level={response.severity} />
											<Badge tone="outline">
												{DOMAIN_LABELS[response.domain]}
											</Badge>
										</span>
										<span className="text-[11px] text-muted">
											{response.title}
										</span>
									</div>
								</td>
								<td className="max-w-xs px-4 py-2.5">
									{response.matchedTerms.length > 0 ? (
										<div className="flex flex-wrap gap-1">
											{response.matchedTerms.slice(0, 3).map((term) => (
												<Badge key={term} tone="neutral">
													{term}
												</Badge>
											))}
										</div>
									) : (
										<span className="text-[11px] text-faint">
											{response.ruleName ??
												(response.method === "scale"
													? "Likert scale answer"
													: "Default domain")}
										</span>
									)}
								</td>
								<td className="px-4 py-2.5">
									{response.matchedStudentId ? (
										<Link
											to="/students/$studentId"
											params={{ studentId: response.matchedStudentId }}
											className="text-xs font-medium text-accent hover:underline"
										>
											{response.matchedStudentName}
										</Link>
									) : (
										<span className="text-[11px] text-faint">unmatched</span>
									)}
								</td>
								<td className="px-4 py-2.5">
									<Badge
										tone={
											response.status === "classified"
												? "accent"
												: response.status === "ignored"
													? "neutral"
													: "outline"
										}
									>
										{RESPONSE_STATUS_LABELS[response.status]}
									</Badge>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</Panel>
	);
}
