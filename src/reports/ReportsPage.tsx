import { useConvexAction } from "@convex-dev/react-query";
import { Printer, Sparkle } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { MetricCard } from "@/design-system/metrics";
import {
	Button,
	cx,
	Panel,
	PanelBody,
	PanelHeader,
	Select,
} from "@/design-system/ui";
import { errorText } from "@/lib/errors";
import { formatDate, formatNumber } from "@/lib/format";
import { api } from "@/lib/queries";
import { PageBody, PageHeader } from "@/shell/AppShell";

const DAY = 86_400_000;

type Period = "week" | "month" | "last-month" | "quarter";

const PERIODS: Array<{ value: Period; label: string }> = [
	{ value: "week", label: "Last 7 days" },
	{ value: "month", label: "This month so far" },
	{ value: "last-month", label: "Last month" },
	{ value: "quarter", label: "Last 3 months" },
];

function rangeOf(period: Period, now: Date) {
	const end = now.getTime();
	const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
	if (period === "week") return { from: end - 7 * DAY, to: end };
	if (period === "month") return { from: monthStart, to: end };
	if (period === "quarter") return { from: end - 91 * DAY, to: end };
	return {
		from: new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime(),
		to: monthStart - 1,
	};
}

export function ReportsPage() {
	const [period, setPeriod] = useState<Period>("month");
	const [text, setText] = useState("");
	const draft = useMutation({
		mutationFn: useConvexAction(api.ai.draftReport),
	});
	const range = rangeOf(period, new Date());

	return (
		<>
			<PageHeader
				title="Reports"
				description="Make a short report for university management. Pick a period, let the helper write a first draft from the real numbers, then edit and print."
			/>
			<PageBody className="flex flex-col gap-5">
				<Panel>
					<PanelBody className="flex flex-wrap items-center gap-3 pt-5">
						<span className="text-sm text-ink-soft">Report on</span>
						<Select
							value={period}
							onChange={(value) => setPeriod(value as Period)}
							ariaLabel="Report period"
							className="h-9 text-sm"
							options={PERIODS}
						/>
						<span className="text-xs text-muted">
							{formatDate(range.from)} to {formatDate(range.to)}
						</span>
						<div className="ml-auto flex gap-2">
							{text ? (
								<Button
									variant="outline"
									size="md"
									onClick={() => window.print()}
								>
									<Printer size={15} />
									Print or save as PDF
								</Button>
							) : null}
							<Button
								variant="primary"
								size="md"
								disabled={draft.isPending}
								onClick={() =>
									draft.mutate(range, {
										onSuccess: (result) => setText(result.markdown),
									})
								}
							>
								<Sparkle size={15} weight="fill" />
								{draft.isPending
									? "Writing the draft"
									: text
										? "Write a new draft"
										: "Write the draft"}
							</Button>
						</div>
					</PanelBody>
				</Panel>

				{draft.error ? (
					<p className="text-sm text-risk-critical">{errorText(draft.error)}</p>
				) : null}

				{draft.data ? (
					<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
						<MetricCard
							label="Issues raised"
							value={formatNumber(draft.data.facts.raised)}
						/>
						<MetricCard
							label="Issues solved"
							value={formatNumber(draft.data.facts.solved)}
							tone="accent"
						/>
						<MetricCard
							label="Open today"
							value={formatNumber(draft.data.facts.openNow)}
						/>
						<MetricCard
							label="Need a top decision"
							value={formatNumber(draft.data.facts.withVc)}
							tone={draft.data.facts.withVc > 0 ? "warn" : "default"}
						/>
					</div>
				) : null}

				{draft.isPending && !text ? (
					<Panel>
						<PanelBody className="flex flex-col gap-2 pt-5">
							{[100, 92, 96, 70, 88, 60].map((width) => (
								<div
									key={width}
									className="h-3 animate-pulse rounded bg-panel-muted"
									style={{ width: `${width}%` }}
								/>
							))}
						</PanelBody>
					</Panel>
				) : null}

				{text ? (
					<div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
						<Panel>
							<PanelHeader
								title="Edit"
								description="Change anything. The preview updates as you type."
							/>
							<PanelBody>
								<textarea
									value={text}
									onChange={(event) => setText(event.target.value)}
									aria-label="Report text"
									className="h-[520px] w-full resize-y rounded-md border border-border bg-panel px-3 py-2 font-mono text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
								/>
							</PanelBody>
						</Panel>
						<Panel className="print-area">
							<PanelBody className="pt-6">
								<p className="text-xs text-muted">
									Student Affairs, Pan-Atlantic University
								</p>
								<h2 className="mt-1 text-lg font-semibold text-ink">
									Student experience report, {formatDate(range.from)} to{" "}
									{formatDate(range.to)}
								</h2>
								<Markdown text={text} />
							</PanelBody>
						</Panel>
					</div>
				) : null}
			</PageBody>
		</>
	);
}

function Inline({ text }: { text: string }) {
	let at = 0;
	const parts = text.split(/(\*\*[^*]+\*\*)/g).map((part) => {
		const piece = { part, at };
		at += part.length;
		return piece;
	});
	return (
		<>
			{parts.map(({ part, at }) =>
				part.startsWith("**") && part.endsWith("**") ? (
					<strong key={at} className="font-semibold text-ink">
						{part.slice(2, -2)}
					</strong>
				) : (
					<Fragment key={at}>{part}</Fragment>
				),
			)}
		</>
	);
}

type Block = { id: number } & (
	| { kind: "heading"; text: string; level: number }
	| { kind: "list"; items: Array<{ id: number; text: string }> }
	| { kind: "paragraph"; text: string }
);

function parse(text: string) {
	const blocks: Array<Block> = [];
	for (const [id, raw] of text.split("\n").entries()) {
		const line = raw.trim();
		const last = blocks.at(-1);
		const heading = /^(#{1,4})\s+(.*)$/.exec(line);
		const bullet = /^[-*]\s+(.*)$/.exec(line);
		if (!line) blocks.push({ id, kind: "paragraph", text: "" });
		else if (heading)
			blocks.push({
				id,
				kind: "heading",
				text: heading[2],
				level: heading[1].length,
			});
		else if (bullet && last?.kind === "list")
			last.items.push({ id, text: bullet[1] });
		else if (bullet)
			blocks.push({ id, kind: "list", items: [{ id, text: bullet[1] }] });
		else if (last?.kind === "paragraph" && last.text)
			last.text = `${last.text} ${line}`;
		else blocks.push({ id, kind: "paragraph", text: line });
	}
	return blocks.filter((block) => block.kind !== "paragraph" || block.text);
}

function Markdown({ text }: { text: string }) {
	return (
		<div className="mt-4 flex flex-col gap-3 text-sm leading-relaxed text-ink-soft">
			{parse(text).map((block) => {
				const key = block.id;
				if (block.kind === "heading")
					return (
						<h3
							key={key}
							className={cx(
								"font-semibold text-ink",
								block.level === 1 ? "text-base" : "mt-2 text-sm",
							)}
						>
							<Inline text={block.text} />
						</h3>
					);
				if (block.kind === "list")
					return (
						<ul key={key} className="ml-4 list-disc space-y-1">
							{block.items.map((item) => (
								<li key={item.id}>
									<Inline text={item.text} />
								</li>
							))}
						</ul>
					);
				return (
					<p key={key}>
						<Inline text={block.text} />
					</p>
				);
			})}
		</div>
	);
}
