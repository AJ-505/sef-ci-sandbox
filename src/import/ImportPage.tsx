import {
	FileArrowUp,
	UploadSimple,
	WarningCircle,
} from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
	Badge,
	Button,
	cx,
	EmptyState,
	FieldLabel,
	Panel,
	PanelBody,
	PanelHeader,
	Select,
} from "@/design-system/ui";
import { errorText } from "@/lib/errors";
import { formatNumber, formatPercent, relativeTime } from "@/lib/format";
import { api } from "@/lib/queries";
import { useStaffMutation, useStaffQuery } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";
import { type ColumnMapping, NO_COLUMNS, previewIsCurrent } from "./mapping";

const SAMPLE = `Student Number,Classes Attended,Classes Held
PAU/2025/0064,41,48
PAU/2024/0136,30,48
PAU/2023/0061,9,48`;

type Preview = {
	totalRows: number;
	headers: string[];
	matched: Array<{
		studentId: string;
		studentNumber: string;
		fullName: string;
		attended: number;
		total: number;
		percentage: number;
		belowFloor: boolean;
	}>;
	unmatched: string[];
	belowFloor: number;
};

export function ImportPage() {
	const { data: rule } = useStaffQuery(api.attendance.rules, {});
	const { data: imports } = useStaffQuery(api.attendance.recentImports, {});

	const [csv, setCsv] = useState("");
	const [fileName, setFileName] = useState<string | null>(null);
	const [period, setPeriod] = useState(defaultPeriod());
	const [columns, setColumns] = useState<ColumnMapping>(NO_COLUMNS);
	const [preview, setPreview] = useState<Preview | null>(null);
	const [previewMapping, setPreviewMapping] = useState<ColumnMapping | null>(
		null,
	);
	const [result, setResult] = useState<string | null>(null);
	const fileInput = useRef<HTMLInputElement>(null);

	const headers = preview?.headers ?? guessHeaders(csv);

	const runPreview = useMutation({
		mutationFn: useStaffMutation(api.attendance.preview),
	});
	const commit = useMutation({
		mutationFn: useStaffMutation(api.attendance.commit),
	});

	const canPreview =
		csv.trim().length > 0 &&
		columns.numberColumn.length > 0 &&
		(columns.percentColumn.length > 0 ||
			(columns.attendedColumn.length > 0 && columns.totalColumn.length > 0));

	const previewIsStale =
		preview !== null && !previewIsCurrent(previewMapping, columns);
	const canSave = preview !== null && !previewIsStale;

	function clearPreview() {
		setPreview(null);
		setPreviewMapping(null);
	}

	function setColumn(key: keyof ColumnMapping, value: string) {
		setColumns((current) => ({ ...current, [key]: value }));
		clearPreview();
		setResult(null);
	}

	async function onFile(file: File) {
		const text = await file.text();
		setCsv(text);
		setFileName(file.name);
		clearPreview();
		setResult(null);
		const guessed = guessHeaders(text);
		applyGuesses(guessed);
	}

	function applyGuesses(list: string[]) {
		const find = (...words: string[]) =>
			list.find((header) =>
				words.some((word) => header.toLowerCase().includes(word)),
			) ?? "";
		setColumns((current) => ({
			numberColumn:
				current.numberColumn ||
				find("student number", "matric", "reg no", "id"),
			percentColumn: current.percentColumn || find("percent", "%", "rate"),
			attendedColumn:
				current.attendedColumn || find("attended", "present", "held by"),
			totalColumn: current.totalColumn || find("held", "total", "classes"),
		}));
	}

	async function loadSample() {
		setCsv(SAMPLE);
		setFileName("sample-sims-attendance.csv");
		clearPreview();
		setResult(null);
		const guessed = guessHeaders(SAMPLE);
		setColumns({
			numberColumn: guessed[0] ?? "",
			percentColumn: "",
			attendedColumn: guessed[1] ?? "",
			totalColumn: guessed[2] ?? "",
		});
	}

	async function doPreview() {
		setResult(null);
		const data = await runPreview.mutateAsync({
			csv,
			studentNumberColumn: columns.numberColumn,
			attendedColumn: columns.attendedColumn || undefined,
			totalColumn: columns.totalColumn || undefined,
			percentageColumn: columns.percentColumn || undefined,
		});
		setPreview(data as Preview);
		setPreviewMapping(columns);
	}

	async function doCommit() {
		const data = await commit.mutateAsync({
			csv,
			period,
			studentNumberColumn: columns.numberColumn,
			attendedColumn: columns.attendedColumn || undefined,
			totalColumn: columns.totalColumn || undefined,
			percentageColumn: columns.percentColumn || undefined,
		});
		setResult(
			`Saved ${formatNumber(data.saved)} new rows and updated ${formatNumber(data.updated)}. ${formatNumber(data.belowFloor)} students are below ${rule.floor}%, and ${formatNumber(data.opened)} new concerns were opened.`,
		);
		clearPreview();
		setCsv("");
		setFileName(null);
	}

	return (
		<>
			<PageHeader
				title="Bring in a spreadsheet"
				description={`Paste or upload the SIMS attendance export. Match the columns once, look at what the platform sees, then save. Any student under ${rule.floor}% with at least ${rule.minClasses} classes recorded gets a concern on the work list.`}
			/>
			<PageBody className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_20rem]">
				<div className="flex flex-col gap-5">
					<Panel>
						<PanelHeader
							title="1. The file"
							description="A CSV or tab separated export. The header row must be the first line."
						/>
						<PanelBody className="flex flex-col gap-3">
							<div className="flex flex-wrap items-center gap-2">
								<input
									ref={fileInput}
									type="file"
									accept=".csv,.tsv,.txt,text/csv"
									className="hidden"
									onChange={(event) => {
										const file = event.target.files?.[0];
										if (file) void onFile(file);
									}}
								/>
								<Button onClick={() => fileInput.current?.click()}>
									<UploadSimple size={15} />
									Choose a file
								</Button>
								<Button variant="outline" onClick={() => void loadSample()}>
									<FileArrowUp size={15} />
									Use a sample
								</Button>
								{fileName ? (
									<span className="text-xs text-muted">{fileName}</span>
								) : null}
							</div>
							<textarea
								value={csv}
								onChange={(event) => {
									setCsv(event.target.value);
									clearPreview();
									setResult(null);
								}}
								rows={6}
								placeholder="Or paste the rows here, starting with the header line"
								aria-label="Spreadsheet rows"
								className="w-full resize-y rounded-md border border-border bg-panel px-3 py-2 font-mono text-[11px] text-ink placeholder:text-faint focus:border-accent focus:outline-none"
							/>
						</PanelBody>
					</Panel>

					<Panel>
						<PanelHeader
							title="2. Which column is which"
							description="Guesswork is offered, and you can overrule every choice."
						/>
						<PanelBody className="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<ColumnPick
								label="Student number"
								headers={headers}
								value={columns.numberColumn}
								onChange={(value) => setColumn("numberColumn", value)}
							/>
							<ColumnPick
								label="Percentage (or use the two below)"
								headers={headers}
								value={columns.percentColumn}
								onChange={(value) => setColumn("percentColumn", value)}
								allowNone
							/>
							<ColumnPick
								label="Classes attended"
								headers={headers}
								value={columns.attendedColumn}
								onChange={(value) => setColumn("attendedColumn", value)}
								allowNone
							/>
							<ColumnPick
								label="Classes held"
								headers={headers}
								value={columns.totalColumn}
								onChange={(value) => setColumn("totalColumn", value)}
								allowNone
							/>
							<label className="flex flex-col gap-1 sm:col-span-2">
								<FieldLabel>Period this export covers</FieldLabel>
								<input
									value={period}
									onChange={(event) => setPeriod(event.target.value)}
									placeholder="2026-1"
									className="h-9 w-full rounded-md border border-border bg-panel px-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
								/>
								<span className="text-[11px] text-muted">
									Re-importing the same period updates the rows instead of
									adding them twice.
								</span>
							</label>
							<div className="flex flex-wrap items-center gap-2 sm:col-span-2">
								<Button
									variant="outline"
									disabled={!canPreview || runPreview.isPending}
									onClick={() => void doPreview()}
								>
									Look at what it sees
								</Button>
								<Button
									variant="primary"
									disabled={!canSave || commit.isPending}
									onClick={() => void doCommit()}
								>
									Save {preview ? `${preview.matched.length} rows` : ""}
								</Button>
								{previewIsStale ? (
									<span className="flex items-center gap-1.5 text-xs text-risk-critical">
										<WarningCircle size={14} />
										The columns changed since you looked. Look again before you
										save.
									</span>
								) : null}
								{runPreview.error || commit.error ? (
									<span className="flex items-center gap-1.5 text-xs text-risk-critical">
										<WarningCircle size={14} />
										{errorText(runPreview.error ?? commit.error)}
									</span>
								) : null}
								{result ? (
									<span className="text-xs font-medium text-risk-low">
										{result}
									</span>
								) : null}
							</div>
						</PanelBody>
					</Panel>

					{preview ? (
						<Panel>
							<PanelHeader
								title="3. What the platform will record"
								description={`${formatNumber(preview.matched.length)} rows matched a student, ${formatNumber(preview.unmatched.length)} did not. ${formatNumber(preview.belowFloor)} are below ${rule.floor}%.`}
							/>
							<PanelBody className="flex flex-col gap-3">
								{preview.unmatched.length > 0 ? (
									<div className="rounded-md border border-border bg-panel-muted p-3">
										<p className="text-xs font-medium text-ink-soft">
											Not on the register
										</p>
										<p className="mt-1 font-mono text-[11px] text-muted">
											{preview.unmatched.join(", ")}
										</p>
									</div>
								) : null}
								<div className="max-h-[24rem] overflow-y-auto">
									<table className="w-full text-left text-sm">
										<thead className="sticky top-0 bg-panel">
											<tr className="border-b border-border text-[11px] tracking-wide text-muted uppercase">
												<th className="py-2 pr-3 font-medium">Student</th>
												<th className="py-2 pr-3 font-medium">Number</th>
												<th className="py-2 pr-3 text-right font-medium">
													Attended
												</th>
												<th className="py-2 pr-3 text-right font-medium">
													Held
												</th>
												<th className="py-2 text-right font-medium">
													Attendance
												</th>
											</tr>
										</thead>
										<tbody>
											{preview.matched.map((row) => (
												<tr
													key={row.studentId}
													className="border-b border-border/60"
												>
													<td className="py-2 pr-3 text-ink-soft">
														{row.fullName}
													</td>
													<td className="py-2 pr-3 font-mono text-[11px] text-muted">
														{row.studentNumber}
													</td>
													<td className="numeric py-2 pr-3 text-right text-ink-soft">
														{row.attended}
													</td>
													<td className="numeric py-2 pr-3 text-right text-ink-soft">
														{row.total}
													</td>
													<td className="py-2 text-right">
														<span
															className={cx(
																"numeric font-semibold",
																row.belowFloor
																	? "text-risk-critical"
																	: "text-ink",
															)}
														>
															{formatPercent(row.percentage / 100, 1)}
														</span>
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</div>
							</PanelBody>
						</Panel>
					) : null}
				</div>

				<div className="flex flex-col gap-5">
					<Panel>
						<PanelHeader title="Files already in" />
						<PanelBody className="flex flex-col gap-3">
							{imports.length === 0 ? (
								<EmptyState
									title="Nothing imported yet"
									description="The first export you save appears here."
								/>
							) : (
								imports.map((item) => (
									<div key={item.id} className="flex flex-col gap-0.5 text-sm">
										<div className="flex items-center justify-between gap-3">
											<span className="text-ink-soft">{item.fileName}</span>
											<Badge tone="neutral">
												{formatNumber(item.applied)} of{" "}
												{formatNumber(item.rows)} rows
											</Badge>
										</div>
										<span className="text-xs text-muted">
											{relativeTime(item.at)}
											{item.skipped > 0
												? `. ${formatNumber(item.skipped)} did not match a student.`
												: ""}
										</span>
									</div>
								))
							)}
						</PanelBody>
					</Panel>
					<Panel>
						<PanelHeader title="The rule" />
						<PanelBody className="flex flex-col gap-2 text-xs text-muted">
							<p>
								Below {rule.floor}% of classes held puts an attendance risk on
								the student&apos;s record.
							</p>
							<p>
								Under {rule.highBelow}% is high and opens an issue for the
								Director&apos;s office. Under {rule.criticalBelow}% is critical
								and goes to the top of that list.
							</p>
							<p className="text-ink-soft">
								Fewer than {rule.minClasses} classes recorded is not enough to
								judge, so the row is saved and no risk is recorded. A file that
								gives only a percentage is judged on the percentage.
							</p>
						</PanelBody>
					</Panel>
				</div>
			</PageBody>
		</>
	);
}

function ColumnPick({
	label,
	headers,
	value,
	onChange,
	allowNone = false,
}: {
	label: string;
	headers: string[];
	value: string;
	onChange: (value: string) => void;
	allowNone?: boolean;
}) {
	return (
		<div className="flex flex-col gap-1">
			<FieldLabel>{label}</FieldLabel>
			<Select
				ariaLabel={label}
				value={value}
				onChange={onChange}
				className="h-9"
				options={[
					...(allowNone ? [{ value: "", label: "Not used" }] : []),
					...headers.map((header) => ({ value: header, label: header })),
				]}
			/>
		</div>
	);
}

function guessHeaders(csv: string): string[] {
	const firstLine = csv.split(/\r?\n/, 1)[0] ?? "";
	if (!firstLine.includes(",") && !firstLine.includes("\t")) return [];
	return firstLine
		.split(firstLine.includes("\t") ? "\t" : ",")
		.map((value) => value.trim().replace(/^"|"$/g, ""))
		.filter(Boolean);
}

function defaultPeriod() {
	const now = new Date();
	return `${now.getUTCFullYear()}-${now.getUTCMonth() + 1 <= 6 ? 1 : 2}`;
}
