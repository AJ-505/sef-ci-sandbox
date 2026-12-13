import {
	TOUCHPOINT_DESCRIPTIONS,
	TOUCHPOINT_LABELS,
	TOUCHPOINT_SHORT,
	UNIT_LABELS,
} from "@convex/constants";
import { FEED_TOUCHPOINTS } from "@convex/feeds";
import {
	ArrowElbowDownLeft,
	ArrowsLeftRight,
	CircleHalf,
	MagnifyingGlass,
	NotePencil,
	Warning,
} from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Avatar, cx, RiskBadge } from "@/design-system/ui";
import { api } from "@/lib/queries";
import { useActor, useStaffQueryWhen } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import { officeToday } from "@/lib/time";
import { TOUCHPOINT_ICON, touchpointColor } from "@/lib/touchpoints";
import { PAGES, TABS } from "@/shell/nav";
import {
	type Entry,
	groupHits,
	type Hit,
	type Kind,
	type Prepared,
	prepare,
	search,
	splitMarks,
} from "@/shell/search";
import { paletteOpen, useStore } from "@/shell/store";

export type Target =
	| { go: string; search?: Record<string, string> }
	| { run: "theme" | "switch" };

type Visual =
	| { type: "icon"; icon: React.ComponentType<{ size?: number; weight?: "duotone" | "regular" | "fill" }>; color?: string }
	| { type: "person"; name: string }
	| { type: "risk"; level: "low" | "medium" | "high" | "critical" };

type Item = { target: Target; visual: Visual; note?: string };

const KIND_LABEL: Record<Kind, string> = {
	action: "Do",
	page: "Go to",
	touchpoint: "Touchpoints",
	student: "Students",
	issue: "Open issues",
	staff: "Staff",
};

const PER_KIND = 6;

function staticEntries(): Entry<Item>[] {
	const actions: Entry<Item>[] = [
		{
			id: "action:record",
			kind: "action",
			title: "Record a visit or note",
			detail: "Write down what happened",
			terms: ["log", "new", "add", "capture"],
			target: { target: { go: "/log" }, visual: { type: "icon", icon: NotePencil } },
		},
		{
			id: "action:theme",
			kind: "action",
			title: "Switch light and dark",
			detail: "Change the colour theme",
			terms: ["theme", "dark mode", "light mode", "appearance"],
			target: { target: { run: "theme" }, visual: { type: "icon", icon: CircleHalf } },
		},
		{
			id: "action:switch",
			kind: "action",
			title: "Switch profile",
			detail: "Sign out and pick a different person",
			terms: ["sign out", "logout", "profile", "account"],
			target: { target: { run: "switch" }, visual: { type: "icon", icon: ArrowsLeftRight } },
		},
	];
	const pages: Entry<Item>[] = PAGES.map((page) => ({
		id: `page:${page.to}`,
		kind: "page",
		title: page.label,
		detail: page.hint,
		terms: [page.to.replace("/", "")],
		target: { target: { go: page.to }, visual: { type: "icon", icon: page.icon } },
	}));
	const touchpoints: Entry<Item>[] = FEED_TOUCHPOINTS.map((key) => ({
		id: `touchpoint:${key}`,
		kind: "touchpoint",
		title: TOUCHPOINT_LABELS[key],
		detail: TOUCHPOINT_DESCRIPTIONS[key],
		terms: [TOUCHPOINT_SHORT[key], key.replace("_", " ")],
		target: {
			target: { go: "/", search: { tp: key } },
			visual: { type: "icon", icon: TOUCHPOINT_ICON[key], color: touchpointColor(key) },
		},
	}));
	return [...actions, ...pages, ...touchpoints];
}

export type Corpus = FunctionReturnType<typeof api.search.corpus>;

function corpusEntries(corpus: Corpus): Entry<Item>[] {
	const students: Entry<Item>[] = corpus.students.map((student) => ({
		id: `student:${student._id}`,
		kind: "student",
		title: student.fullName,
		detail: `${student.studentNumber} · ${student.programme} · Year ${student.yearOfStudy}`,
		terms: [student.school, ...student.facts],
		boost: student.risk === "critical" ? 3 : student.risk === "high" ? 2 : 0,
		target: {
			target: { go: `/students/${student._id}` },
			visual: { type: "person", name: student.fullName },
			note: student.risk,
		},
	}));
	const issues: Entry<Item>[] = corpus.issues.map((issue) => ({
		id: `issue:${issue._id}`,
		kind: "issue",
		title: issue.summary,
		detail: issue.studentName,
		terms: [issue.type.replaceAll("_", " "), issue.severity],
		target: {
			target: { go: `/issues/${issue._id}` },
			visual: { type: "risk", level: issue.severity },
		},
	}));
	const staff: Entry<Item>[] = corpus.staff.map((member) => ({
		id: `staff:${member._id}`,
		kind: "staff",
		title: member.fullName,
		detail: member.unit ? `${member.title} · ${UNIT_LABELS[member.unit]}` : member.title,
		terms: [member.layer],
		target: {
			target: { go: "/assignment" },
			visual: { type: "person", name: member.fullName },
		},
	}));
	return [...students, ...issues, ...staff];
}

export function Palette() {
	const open = useStore(paletteOpen);
	const [warm, setWarm] = useState(false);

	useEffect(() => {
		if (open) setWarm(true);
		if (warm || open) return;
		const id = window.setTimeout(() => setWarm(true), 2500);
		return () => window.clearTimeout(id);
	}, [open, warm]);

	const { data: corpus, isPending } = useStaffQueryWhen(api.search.corpus, { day: officeToday() }, warm);
	const run = useRunner();
	return <PaletteDialog open={open} corpus={corpus} pending={isPending} onRun={run} />;
}

export function PaletteDialog({
	open,
	corpus,
	pending,
	onRun,
}: {
	open: boolean;
	corpus: Corpus | undefined;
	pending: boolean;
	onRun: (target: Target) => void;
}) {
	const fixed = useMemo(() => prepare(staticEntries()), []);
	const dynamic = useMemo(
		() => (corpus ? prepare(corpusEntries(corpus)) : []),
		[corpus],
	);
	const [query, setQuery] = useState("");
	const [active, setActive] = useState(0);
	const input = useRef<HTMLInputElement>(null);
	const list = useRef<HTMLDivElement>(null);

	useLayoutEffect(() => {
		if (!open) return;
		setQuery("");
		setActive(0);
		input.current?.focus();
	}, [open]);

	const groups = useMemo(() => {
		if (!query.trim()) {
			const starters = fixed.filter(
				(entry) =>
					entry.kind === "action" ||
					(entry.kind === "page" && TABS.some((tab) => `page:${tab.to}` === entry.id)),
			);
			return [
				{ kind: "action" as Kind, hits: starters.filter((e) => e.kind === "action").map(asHit) },
				{ kind: "page" as Kind, hits: starters.filter((e) => e.kind === "page").map(asHit) },
			];
		}
		return groupHits(search([...fixed, ...dynamic], query, 200), PER_KIND);
	}, [query, fixed, dynamic]);

	const flat = useMemo(() => groups.flatMap((group) => group.hits), [groups]);
	const current = Math.min(active, Math.max(0, flat.length - 1));

	useEffect(() => {
		list.current
			?.querySelector(`[data-index="${current}"]`)
			?.scrollIntoView({ block: "nearest" });
	}, [current]);

	const choose = (hit: Hit<Item> | undefined) => {
		if (!hit) return;
		paletteOpen.set(false);
		onRun(hit.entry.target.target);
	};

	const onKeyDown = (event: React.KeyboardEvent) => {
		if (event.key === "ArrowDown" || (event.key === "n" && event.ctrlKey)) {
			event.preventDefault();
			setActive((current + 1) % Math.max(1, flat.length));
		} else if (event.key === "ArrowUp" || (event.key === "p" && event.ctrlKey)) {
			event.preventDefault();
			setActive((current - 1 + flat.length) % Math.max(1, flat.length));
		} else if (event.key === "Enter") {
			event.preventDefault();
			choose(flat[current]);
		} else if (event.key === "Escape") {
			event.preventDefault();
			paletteOpen.set(false);
		}
	};

	const searching = query.trim().length > 0;
	const waiting = searching && pending;
	let index = -1;

	return (
		<div
			className={cx("fixed inset-0 z-50", open ? "" : "pointer-events-none")}
			aria-hidden={!open}
			inert={!open}
		>
			<button
				type="button"
				tabIndex={-1}
				aria-label="Close search"
				onClick={() => paletteOpen.set(false)}
				className={cx(
					"absolute inset-0 cursor-default bg-[rgb(4_10_30/0.28)] transition-opacity duration-200 dark:bg-[rgb(0_3_12/0.6)]",
					open ? "opacity-100" : "opacity-0",
				)}
			/>
			<div
				role="dialog"
				aria-modal="true"
				aria-label="Search"
				className={cx(
					"palette relative mx-auto mt-[11vh] flex max-h-[72vh] w-[min(700px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl transition-[opacity,transform] duration-200 ease-out-expo",
					open ? "translate-y-0 scale-100 opacity-100" : "-translate-y-2 scale-[0.98] opacity-0",
				)}
				onKeyDown={onKeyDown}
			>
				<div className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4">
					<MagnifyingGlass size={19} className="shrink-0 text-accent" weight="bold" />
					<input
						ref={input}
						value={query}
						onChange={(event) => {
							setQuery(event.target.value);
							setActive(0);
						}}
						placeholder="Search students, touchpoints, details and issues"
						aria-label="Search everything"
						aria-controls="palette-results"
						aria-activedescendant={flat[current] ? `palette-${flat[current].entry.id}` : undefined}
						role="combobox"
						aria-expanded={open}
						spellCheck={false}
						autoComplete="off"
						className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
					/>
					<span className="kbd">Esc</span>
				</div>

				<div
					ref={list}
					id="palette-results"
					role="listbox"
					aria-label="Results"
					className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 py-2"
				>
					{groups.map((group) => (
						<div key={group.kind} className="pb-1.5" role="presentation">
							<p className="eyebrow px-2.5 pt-2 pb-1.5">{KIND_LABEL[group.kind]}</p>
							{group.hits.map((hit) => {
								index += 1;
								const position = index;
								return (
									<Row
										key={hit.entry.id}
										hit={hit}
										index={position}
										active={position === current}
										onHover={() => setActive(position)}
										onChoose={() => choose(hit)}
									/>
								);
							})}
						</div>
					))}
					{waiting ? (
						<p className="px-3 py-3 text-xs text-muted">Loading students and issues…</p>
					) : null}
					{searching && flat.length === 0 && !waiting ? (
						<div className="px-3 py-10 text-center">
							<p className="text-sm text-ink-soft">Nothing matches “{query.trim()}”</p>
							<p className="mt-1 text-xs text-muted">
								Try a name, a student number, a hall, a club or a touchpoint.
							</p>
						</div>
					) : null}
				</div>

				<div className="flex shrink-0 items-center gap-4 border-t border-border px-4 py-2 text-[11px] text-muted">
					<span className="flex items-center gap-1.5">
						<span className="kbd">↑</span>
						<span className="kbd">↓</span>
						move
					</span>
					<span className="flex items-center gap-1.5">
						<span className="kbd">
							<ArrowElbowDownLeft size={11} weight="bold" />
						</span>
						open
					</span>
					<span className="ml-auto hidden sm:inline">Start typing anywhere to search</span>
				</div>
			</div>
		</div>
	);
}

function asHit(entry: Prepared<Item>): Hit<Item> {
	return { entry, score: 0, marks: [] };
}

function Row({
	hit,
	index,
	active,
	onHover,
	onChoose,
}: {
	hit: Hit<Item>;
	index: number;
	active: boolean;
	onHover: () => void;
	onChoose: () => void;
}) {
	const { entry } = hit;
	const { visual, note } = entry.target;
	return (
		<div
			id={`palette-${entry.id}`}
			role="option"
			aria-selected={active}
			data-index={index}
			tabIndex={-1}
			onPointerMove={active ? undefined : onHover}
			onClick={onChoose}
			onKeyDown={(event) => {
				if (event.key === "Enter") onChoose();
			}}
			className={cx(
				"group flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2",
				active ? "bg-accent-soft" : "",
			)}
		>
			<Glyph visual={visual} />
			<div className="min-w-0 flex-1">
				<p className={cx("truncate text-[13.5px]", active ? "text-ink" : "text-ink-soft")}>
					{splitMarks(entry.title, hit.marks).map((part, at) =>
						part.marked ? (
							<mark key={at} className="rounded-[3px] bg-transparent font-semibold text-accent">
								{part.text}
							</mark>
						) : (
							<span key={at}>{part.text}</span>
						),
					)}
				</p>
				<p className="truncate text-[11.5px] text-muted">
					{hit.because ? (
						<span className="font-medium text-accent">{hit.because}</span>
					) : (
						entry.detail
					)}
				</p>
			</div>
			{note === "critical" || note === "high" ? <RiskBadge level={note} /> : null}
			<ArrowElbowDownLeft
				size={14}
				weight="bold"
				className={cx("shrink-0 text-accent", active ? "opacity-100" : "opacity-0")}
			/>
		</div>
	);
}

function Glyph({ visual }: { visual: Visual }) {
	if (visual.type === "person") return <Avatar name={visual.name} size={30} />;
	if (visual.type === "risk") {
		return (
			<span className="grid size-[30px] shrink-0 place-items-center rounded-lg bg-panel-muted">
				<Warning
					size={15}
					weight="fill"
					className={
						visual.level === "critical"
							? "text-risk-critical"
							: visual.level === "high"
								? "text-risk-high"
								: "text-risk-medium"
					}
				/>
			</span>
		);
	}
	const Icon = visual.icon;
	const color = visual.color ?? "var(--accent)";
	return (
		<span
			className="grid size-[30px] shrink-0 place-items-center rounded-lg"
			style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}
		>
			<Icon size={16} weight="duotone" />
		</span>
	);
}

function useRunner() {
	const navigate = useNavigate();
	const { toggle } = useTheme();
	const { signOut } = useActor();
	return (target: Target) => {
		if ("run" in target) {
			if (target.run === "theme") toggle();
			else void signOut();
			return;
		}
		void navigate({ to: target.go, search: target.search ?? {} });
	};
}
