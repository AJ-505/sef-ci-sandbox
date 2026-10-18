import type { SignalDomain } from "@convex/constants";
import {
	DOMAIN_LABELS,
	RESIDENCE_LABELS,
	RISK_DESCRIPTIONS,
	RISK_LABELS,
	STUDENT_STATUS_LABELS,
	TOUCHPOINT_LABELS,
	UNIT_LABELS,
} from "@convex/constants";
import { useConvexMutation } from "@convex-dev/react-query";
import {
	ArrowLeft,
	BookOpen,
	Heartbeat,
	House,
	LockKey,
	Student,
	Wallet,
} from "@phosphor-icons/react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useParams } from "@tanstack/react-router";
import { useState } from "react";
import {
	Avatar,
	Badge,
	Button,
	cx,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
	RiskBadge,
} from "@/design-system/ui";
import { errorText } from "@/lib/errors";
import {
	formatDate,
	formatDecimal,
	formatPercent,
	relativeTime,
} from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { compareLevel, DOMAIN_COLOR_VAR, RISK_BG } from "@/lib/risk";
import { useActor } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";

const DOMAIN_ICON: Record<
	SignalDomain,
	React.ComponentType<{ size?: number; weight?: "regular" | "fill" }>
> = {
	academic: BookOpen,
	engagement: Student,
	wellbeing: Heartbeat,
	support: Student,
	financial: Wallet,
	residence: House,
	co_curricular: Student,
};

export function StudentProfilePage() {
	const { studentId } = useParams({ from: "/students/$studentId" });
	const { token } = useActor();
	const { data: profile } = useSuspenseQuery(
		convexQuery(api.analytics.studentProfile, {
			token,
			studentId: studentId as never,
		}),
	);

	if (!profile) {
		return (
			<>
				<PageHeader title="Student not found" />
				<PageBody>
					<EmptyState
						title="This record is unavailable"
						description="It may have been removed."
					/>
				</PageBody>
			</>
		);
	}

	const {
		student,
		signals,
		indicators,
		alerts,
		actions,
		domainCounts,
		touchpoints,
		riskLevel,
	} = profile;
	const activeIndicators = indicators
		.filter((indicator) => indicator.active)
		.sort((a, b) => compareLevel(a.level, b.level));
	const totalSignals = signals.length;

	return (
		<>
			<div className="border-b border-border px-5 pt-4 md:px-8">
				<Link
					to="/students"
					search={{}}
					className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
				>
					<ArrowLeft size={14} weight="bold" />
					Back to directory
				</Link>
			</div>
			<PageHeader
				title={student.fullName}
				description={`${student.studentNumber} · ${student.programme} · ${student.school}`}
				actions={<RiskBadge level={riskLevel} className="px-2 py-1 text-xs" />}
			/>

			<PageBody className="flex flex-col gap-5">
				<div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
					<Panel className="xl:col-span-2">
						<PanelBody className="flex flex-wrap items-center gap-5 pt-5">
							<Avatar name={student.fullName} size={64} />
							<dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
								<Stat
									label="Status"
									value={STUDENT_STATUS_LABELS[student.status]}
								/>
								<Stat
									label="GPA"
									value={`${formatDecimal(student.gpa)} / 5.00`}
								/>
								<Stat label="Year" value={`Year ${student.yearOfStudy}`} />
								<Stat label="Cohort" value={student.cohort} />
								<Stat
									label="Residence"
									value={RESIDENCE_LABELS[student.residence]}
								/>
								<Stat
									label="Financial aid"
									value={student.onFinancialAid ? "Enrolled" : "None"}
								/>
								<Stat label="Enrolled" value={formatDate(student.enrolledAt)} />
								<Stat label="Sources" value={`${touchpoints.length} of 12`} />
							</dl>
						</PanelBody>
					</Panel>

					<Panel>
						<PanelHeader
							title="Engagement mix"
							description={`${totalSignals} records on file`}
						/>
						<PanelBody className="flex flex-col gap-2.5">
							{(Object.keys(domainCounts) as SignalDomain[])
								.sort((a, b) => domainCounts[b] - domainCounts[a])
								.map((domain) => {
									const share = totalSignals
										? domainCounts[domain] / totalSignals
										: 0;
									return (
										<div key={domain} className="flex items-center gap-2.5">
											<span
												className="size-2 rounded-full"
												style={{ background: DOMAIN_COLOR_VAR[domain] }}
											/>
											<span className="text-xs text-ink-soft">
												{DOMAIN_LABELS[domain]}
											</span>
											<span className="ml-auto numeric text-xs text-muted">
												{domainCounts[domain]}
											</span>
											<span className="numeric w-9 text-right text-xs font-medium text-ink">
												{formatPercent(share)}
											</span>
										</div>
									);
								})}
						</PanelBody>
					</Panel>
				</div>

				<div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
					<Panel className="xl:col-span-2">
						<PanelHeader
							title="What we recorded"
							description="Everything recorded, newest first"
						/>
						<PanelBody className="pt-1">
							{signals.length === 0 ? (
								<EmptyState title="Nothing recorded yet" />
							) : (
								<ol className="relative ml-2 border-l border-border">
									{signals.slice(0, 24).map((signal) => {
										const Icon = DOMAIN_ICON[signal.domain];
										const negative =
											signal.severity === "high" ||
											signal.severity === "critical";
										return (
											<li key={signal._id} className="relative py-2.5 pl-5">
												<span
													className={cx(
														"absolute top-3.5 -left-[7px] grid size-3.5 place-items-center rounded-full border-2 border-panel",
														RISK_BG[signal.severity],
													)}
												/>
												<div className="flex items-start gap-3">
													<span
														className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md"
														style={{
															background: `color-mix(in srgb, ${DOMAIN_COLOR_VAR[signal.domain]} 14%, transparent)`,
															color: DOMAIN_COLOR_VAR[signal.domain],
														}}
													>
														<Icon size={15} />
													</span>
													<div className="min-w-0 flex-1">
														<div className="flex items-center gap-2">
															<p className="truncate text-sm font-medium text-ink">
																{signal.title}
															</p>
															{signal.value != null ? (
																<Badge tone="outline">{signal.value}%</Badge>
															) : null}
														</div>
														{signal.redacted ? (
															<RedactedNote
																studentName={student.fullName}
																logId={signal.logId}
																revealable={signal.revealable}
															/>
														) : (
															<p className="text-xs text-muted">
																{signal.detail}
															</p>
														)}
														<p className="mt-0.5 text-[11px] text-faint">
															{TOUCHPOINT_LABELS[signal.source]} ·{" "}
															{relativeTime(signal.occurredAt)}
															{negative ? " · flagged" : ""}
														</p>
													</div>
												</div>
											</li>
										);
									})}
								</ol>
							)}
						</PanelBody>
					</Panel>

					<div className="flex flex-col gap-5">
						<Panel>
							<PanelHeader
								title="Warnings on record"
								description="What is raising a concern now"
							/>
							<PanelBody className="flex flex-col gap-3 pt-1">
								{activeIndicators.length === 0 ? (
									<EmptyState
										title="Nothing raising a concern"
										description="This student is within every threshold."
									/>
								) : (
									activeIndicators.map((indicator) => (
										<div
											key={indicator._id}
											className="rounded-md border border-border p-3"
										>
											<div className="flex items-center justify-between gap-2">
												<span className="text-sm font-medium text-ink">
													{RISK_LABELS[indicator.type]}
												</span>
												<RiskBadge level={indicator.level} />
											</div>
											<p className="mt-1 text-xs text-muted">
												{RISK_DESCRIPTIONS[indicator.type]}
											</p>
											<div className="mt-2 flex items-center gap-2">
												<div className="h-1.5 flex-1 overflow-hidden rounded-full bg-panel-muted">
													<span
														className={cx(
															"block h-full rounded-full",
															RISK_BG[indicator.level],
														)}
														style={{ width: `${indicator.score}%` }}
													/>
												</div>
												<span className="numeric text-[11px] font-medium text-ink-soft">
													{indicator.score}
												</span>
											</div>
										</div>
									))
								)}
							</PanelBody>
						</Panel>

						<Panel>
							<PanelHeader
								title="Support actions"
								description={`${alerts.length} issues · ${actions.length} support actions`}
							/>
							<PanelBody className="pt-1">
								{actions.length === 0 ? (
									<EmptyState
										title="No support actions recorded"
										description="Support actions appear here when an issue is raised."
									/>
								) : (
									<ul className="flex flex-col gap-2.5">
										{actions.map((action) => (
											<li
												key={action._id}
												className="rounded-md border border-border p-3"
											>
												<div className="flex items-center justify-between gap-2">
													<span className="text-sm font-medium text-ink">
														{action.title}
													</span>
													<Badge
														tone={
															action.status === "completed"
																? "accent"
																: "neutral"
														}
													>
														{action.status}
													</Badge>
												</div>
												<p className="mt-1 text-xs text-muted">
													{UNIT_LABELS[action.unit]}
												</p>
												{action.outcome ? (
													<p className="mt-1 text-xs text-ink-soft">
														{action.outcome}
													</p>
												) : null}
											</li>
										))}
									</ul>
								)}
							</PanelBody>
						</Panel>
					</div>
				</div>
			</PageBody>
		</>
	);
}

function RedactedNote({
	studentName,
	logId,
	revealable,
}: {
	studentName: string;
	logId: string | undefined;
	revealable: boolean;
}) {
	const { token } = useActor();
	const [open, setOpen] = useState(false);
	const [reason, setReason] = useState("");
	const [note, setNote] = useState<string | null>(null);
	const reveal = useMutation({
		mutationFn: useConvexMutation(api.capture.revealNote),
	});

	if (note !== null) {
		return (
			<p className="text-xs text-ink-soft">
				{note}
				<span className="ml-1 text-[10px] text-faint">
					(revealed, and recorded)
				</span>
			</p>
		);
	}

	if (!logId || !revealable || !open) {
		return (
			<p className="flex flex-wrap items-center gap-2 text-xs text-muted">
				<LockKey size={12} />
				This is a restricted record. The text is hidden.
				{logId && revealable ? (
					<button
						type="button"
						className="font-medium text-accent hover:underline"
						onClick={() => setOpen(true)}
					>
						Reveal it
					</button>
				) : null}
			</p>
		);
	}

	return (
		<div className="flex flex-col gap-2">
			<p className="text-xs text-muted">
				Say why you need to read {studentName}&apos;s restricted note. The
				reason is written to the audit log with your name.
			</p>
			<input
				value={reason}
				onChange={(event) => setReason(event.target.value)}
				placeholder="Reason (at least a few words)"
				aria-label="Reason for revealing a restricted note"
				className="h-8 w-full rounded-md border border-border bg-panel px-2 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
			/>
			<div className="flex items-center gap-2">
				<Button
					variant="primary"
					size="sm"
					disabled={reason.trim().length < 8 || reveal.isPending}
					onClick={async () => {
						if (!logId) return;
						const result = await reveal.mutateAsync({
							token,
							logId: logId as never,
							reason,
						});
						setNote(result.note);
					}}
				>
					Reveal and record
				</Button>
				<Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
					Cancel
				</Button>
				{reveal.error ? (
					<span className="text-[11px] text-risk-critical">
						{errorText(reveal.error)}
					</span>
				) : null}
			</div>
		</div>
	);
}

function Stat({ label, value }: { label: string; value: string }) {
	return (
		<div className="flex flex-col gap-0.5">
			<dt className="text-[11px] tracking-wide text-muted uppercase">
				{label}
			</dt>
			<dd className="text-sm font-medium text-ink">{value}</dd>
		</div>
	);
}
