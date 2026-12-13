import type { Id } from "@convex/_generated/dataModel";
import { LockKey } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/design-system/ui";
import { errorText } from "@/lib/errors";
import { api } from "@/lib/queries";
import { useStaffMutation } from "@/lib/session";

type Signal = {
	detail: string;
	redacted: boolean;
	revealable: boolean;
	logId?: Id<"logs"> | null;
};

export function SignalText({
	signal,
	studentName,
}: {
	signal: Signal;
	studentName: string;
}) {
	if (!signal.redacted)
		return <p className="text-xs text-muted">{signal.detail}</p>;
	return (
		<RedactedNote
			studentName={studentName}
			logId={signal.logId}
			revealable={signal.revealable}
		/>
	);
}

function RedactedNote({
	studentName,
	logId,
	revealable,
}: {
	studentName: string;
	logId: Id<"logs"> | null | undefined;
	revealable: boolean;
}) {
	const [open, setOpen] = useState(false);
	const [reason, setReason] = useState("");
	const [note, setNote] = useState<string | null>(null);
	const reveal = useMutation({
		mutationFn: useStaffMutation(api.capture.revealNote),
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
							logId,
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
