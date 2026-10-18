import type { Id } from "@convex/_generated/dataModel";
import { useConvexMutation } from "@convex-dev/react-query";
import {
	ArrowRight,
	CheckCircle,
	MagnifyingGlass,
	WarningCircle,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
	Button,
	cx,
	FieldLabel,
	Panel,
	PanelBody,
	PanelHeader,
} from "@/design-system/ui";
import { errorText } from "@/lib/errors";
import { formatDate, relativeTime } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { useActor } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";

const CONCERN_SEVERITIES = ["medium", "high", "critical"] as const;

type Category = {
	value: string;
	label: string;
	unit: string;
	touchpoint: string;
	domain: string;
	sensitive: boolean;
};

type Student = {
	_id: string;
	studentNumber: string;
	fullName: string;
	school: string;
	programme: string;
	yearOfStudy: number;
};

export function LogPage() {
	const { actor, token } = useActor();
	const { data: categories } = useSuspenseQuery(
		convexQuery(api.capture.categories, {}),
	);
	const { data: mine } = useSuspenseQuery(
		convexQuery(api.capture.mineToday, { token }),
	);

	const search = useSearch({ from: "/log" });
	const [mode, setMode] = useState<"log" | "concern">(search.mode ?? "log");
	const [student, setStudent] = useState<Student | null>(null);
	const [category, setCategory] = useState<string>(() => {
		const asked = search.category;
		if (asked && categories.some((item) => item.value === asked)) return asked;
		return pickDefaultCategory(categories, actor.unit);
	});
	const [note, setNote] = useState("");
	const [severity, setSeverity] =
		useState<(typeof CONCERN_SEVERITIES)[number]>("high");
	const [done, setDone] = useState<string | null>(null);

	const clinical =
		category === "clinic_visit" ||
		category === "counselling_session" ||
		category === "chaplaincy_session";

	return (
		<>
			<PageHeader
				title={mode === "log" ? "Record what happened" : "Raise a concern"}
				description={
					mode === "log"
						? "One line per student, the moment the work happens. This is what makes the report write itself."
						: "Say what you noticed. It goes to the unit that can act, and you are told what happened to it."
				}
				actions={
					<div className="flex items-center gap-2">
						<Button
							variant={mode === "log" ? "primary" : "outline"}
							onClick={() => {
								setMode("log");
								setDone(null);
							}}
						>
							Quick log
						</Button>
						<Button
							variant={mode === "concern" ? "primary" : "outline"}
							onClick={() => {
								setMode("concern");
								setDone(null);
							}}
						>
							I am worried
						</Button>
					</div>
				}
			/>
			<PageBody className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_20rem]">
				<div className="flex flex-col gap-5">
					<Panel>
						<PanelHeader
							title="1. Who is it about?"
							description="Search by name or student number."
						/>
						<PanelBody className="flex flex-col gap-3">
							<StudentPicker
								value={student}
								onPick={(next) => {
									setStudent(next);
									setDone(null);
								}}
							/>
						</PanelBody>
					</Panel>

					<Panel>
						<PanelHeader
							title="2. What did you do?"
							description={
								mode === "concern"
									? "Pick the closest match. The unit that owns it will get the concern."
									: "Pick one. Nothing else is needed."
							}
						/>
						<PanelBody>
							<div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
								{categories.map((item) => (
									<button
										key={item.value}
										type="button"
										aria-pressed={item.value === category}
										onClick={() => {
											setCategory(item.value);
											setDone(null);
										}}
										className={cx(
											"flex flex-col items-start gap-1 rounded-md border px-3 py-2 text-left transition-colors",
											item.value === category
												? "border-accent bg-accent-soft/50 text-ink"
												: "border-border bg-panel text-ink-soft hover:border-border-strong hover:text-ink",
										)}
									>
										<span className="text-xs font-medium">{item.label}</span>
										<span className="text-[10px] text-muted">
											{item.unit === "student_affairs"
												? "Student Affairs"
												: item.touchpoint.replace(/_/g, " ")}
										</span>
									</button>
								))}
							</div>
						</PanelBody>
					</Panel>

					<Panel>
						<PanelHeader
							title={
								mode === "concern"
									? "3. What did you notice?"
									: "3. Anything to add?"
							}
							description={
								clinical
									? "Counselling, clinic and chaplaincy records keep the fact that the student was seen, never what was said."
									: mode === "concern"
										? "This is the line the officer will read first."
										: "Optional. Skip it if the category says enough."
							}
						/>
						<PanelBody className="flex flex-col gap-3">
							{mode === "concern" ? (
								<div className="flex flex-wrap items-center gap-2">
									<FieldLabel>How serious</FieldLabel>
									{CONCERN_SEVERITIES.map((level) => (
										<Button
											key={level}
											variant={severity === level ? "primary" : "outline"}
											onClick={() => setSeverity(level)}
										>
											{level}
										</Button>
									))}
								</div>
							) : null}
							{clinical ? (
								<p className="rounded-md border border-border bg-panel-muted px-3 py-2 text-xs text-muted">
									Nothing you type here is saved. Only the unit, the category
									and the date are recorded.
								</p>
							) : (
								<textarea
									value={note}
									onChange={(event) => setNote(event.target.value)}
									rows={3}
									placeholder={
										mode === "concern"
											? "What did you notice, and what do you think should happen?"
											: "Anything worth remembering"
									}
									className="w-full resize-y rounded-md border border-border bg-panel px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
								/>
							)}
							<SaveButton
								token={token}
								mode={mode}
								student={student}
								category={category}
								note={clinical ? "" : note}
								severity={severity}
								onDone={(message) => {
									setDone(message);
									setNote("");
								}}
							/>
							{done ? (
								<p className="flex items-center gap-1.5 text-xs font-medium text-risk-low">
									<CheckCircle size={14} weight="fill" />
									{done}
								</p>
							) : null}
						</PanelBody>
					</Panel>
				</div>

				<div className="flex flex-col gap-5">
					<Panel>
						<PanelHeader
							title="Your week"
							description="What you have recorded."
						/>
						<PanelBody className="flex flex-col gap-2">
							<Stat label="Today" value={mine.today} />
							<Stat label="This week" value={mine.week} />
							<Stat label="Students" value={mine.students} />
							<p className="text-[11px] text-muted">
								{mine.lastAt
									? `Last entry ${relativeTime(mine.lastAt).toLowerCase()}`
									: "No entries yet."}
							</p>
						</PanelBody>
					</Panel>
					<Panel>
						<PanelHeader
							title="Only what you may see"
							description="The server decides, not the screen."
						/>
						<PanelBody className="flex flex-col gap-2 text-xs text-muted">
							<p>
								Counselling, clinic and chaplaincy records carry the fact of a
								visit, not its content.
							</p>
							<p>
								Your office sees its own records. The Director&apos;s office
								sees that a visit happened. The Vice-Chancellor&apos;s office
								reads totals, never individual entries.
							</p>
						</PanelBody>
					</Panel>
				</div>
			</PageBody>
		</>
	);
}

function pickDefaultCategory(categories: Category[], unit: string | null) {
	const own = categories.find((item) => item.unit === unit && !item.sensitive);
	return own?.value ?? categories[0]?.value ?? "mentor_meeting";
}

function Stat({ label, value }: { label: string; value: number }) {
	return (
		<div className="flex items-center justify-between">
			<span className="text-xs text-muted">{label}</span>
			<span className="numeric text-sm font-semibold text-ink">{value}</span>
		</div>
	);
}

function StudentPicker({
	value,
	onPick,
}: {
	value: Student | null;
	onPick: (student: Student | null) => void;
}) {
	const { token } = useActor();
	const [term, setTerm] = useState("");
	const search = useQuery({
		...convexQuery(api.capture.findStudent, { term }),
		enabled: term.trim().length >= 2,
	});
	const { data: recent } = useSuspenseQuery(
		convexQuery(api.capture.recentStudent, { token }),
	);

	if (value) {
		return (
			<div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-accent bg-accent-soft/40 px-3 py-2">
				<div>
					<p className="text-sm font-medium text-ink">{value.fullName}</p>
					<p className="text-xs text-muted">
						{value.studentNumber} · {value.programme} · Year {value.yearOfStudy}
					</p>
				</div>
				<Button variant="outline" onClick={() => onPick(null)}>
					Change
				</Button>
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-3">
			<div className="flex items-center gap-2 rounded-md border border-border bg-panel px-3">
				<MagnifyingGlass size={15} className="text-faint" />
				<input
					value={term}
					onChange={(event) => setTerm(event.target.value)}
					placeholder="Start typing a name, or paste a student number"
					aria-label="Find a student"
					className="h-9 flex-1 bg-transparent text-sm text-ink placeholder:text-faint focus:outline-none"
				/>
			</div>
			{term.trim().length >= 2 ? (
				<List
					rows={(search.data ?? []).map((student) => ({
						key: student._id,
						title: student.fullName,
						meta: `${student.studentNumber} · ${student.programme} · Year ${student.yearOfStudy}`,
						student,
					}))}
					onPick={onPick}
					empty={`Nobody matches "${term.trim()}".`}
				/>
			) : (
				<List
					rows={recent.map((row) => ({
						key: row.studentId,
						title: row.fullName,
						meta: `${row.studentNumber} · last ${formatDate(row.at)}`,
						student: {
							_id: row.studentId,
							studentNumber: row.studentNumber,
							fullName: row.fullName,
							school: "",
							programme: "",
							yearOfStudy: 0,
						},
					}))}
					onPick={onPick}
					empty="Nobody yet. Type a name above."
					heading="Recently seen by you"
				/>
			)}
		</div>
	);
}

function List({
	rows,
	onPick,
	empty,
	heading,
}: {
	rows: Array<{ key: string; title: string; meta: string; student: Student }>;
	onPick: (student: Student) => void;
	empty: string;
	heading?: string;
}) {
	if (rows.length === 0)
		return <p className="px-1 text-xs text-muted">{empty}</p>;
	return (
		<div className="flex flex-col">
			{heading ? (
				<p className="px-1 pb-1 text-[10px] font-medium tracking-wide text-faint uppercase">
					{heading}
				</p>
			) : null}
			{rows.map((row) => (
				<button
					key={row.key}
					type="button"
					onClick={() => onPick(row.student)}
					className="-mx-1 flex items-center justify-between gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-panel-muted"
				>
					<span className="min-w-0">
						<span className="block truncate text-sm text-ink">{row.title}</span>
						<span className="block truncate text-xs text-muted">
							{row.meta}
						</span>
					</span>
					<ArrowRight size={14} className="shrink-0 text-faint" />
				</button>
			))}
		</div>
	);
}

function SaveButton({
	token,
	mode,
	student,
	category,
	note,
	severity,
	onDone,
}: {
	token: string;
	mode: "log" | "concern";
	student: Student | null;
	category: string;
	note: string;
	severity: (typeof CONCERN_SEVERITIES)[number];
	onDone: (message: string) => void;
}) {
	const record = useMutation({
		mutationFn: useConvexMutation(api.capture.record),
	});
	const raise = useMutation({
		mutationFn: useConvexMutation(api.capture.raiseConcern),
	});
	const busy = record.isPending || raise.isPending;
	const error = record.error ?? raise.error;

	const ready = useMemo(() => {
		if (!student) return false;
		if (mode === "concern") return note.trim().length > 0;
		return true;
	}, [student, mode, note]);

	return (
		<div className="flex flex-wrap items-center gap-3">
			<Button
				variant="primary"
				size="md"
				disabled={!ready || busy}
				onClick={async () => {
					if (!student) return;
					if (mode === "log") {
						await record.mutateAsync({
							token,
							studentId: student._id as Id<"students">,
							category: category as never,
							note,
						});
						onDone(`Recorded ${student.fullName}.`);
						return;
					}
					const result = await raise.mutateAsync({
						token,
						studentId: student._id as Id<"students">,
						category: category as never,
						severity,
						note,
					});
					onDone(
						result.opened
							? `Concern raised. ${student.fullName} is now on the work list.`
							: `Added to the open concern about ${student.fullName}.`,
					);
				}}
			>
				{mode === "log" ? "Save the entry" : "Send the concern"}
			</Button>
			{!student ? (
				<span className="text-xs text-muted">Pick the student first.</span>
			) : null}
			{error ? (
				<span className="flex items-center gap-1.5 text-xs text-risk-critical">
					<WarningCircle size={14} />
					{errorText(error)}
				</span>
			) : null}
		</div>
	);
}
