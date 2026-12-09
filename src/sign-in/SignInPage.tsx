import type { Id } from "@convex/_generated/dataModel";
import { SignIn, SignOut, UserCircle } from "@phosphor-icons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Badge, cx } from "@/design-system/ui";
import { errorText } from "@/lib/errors";
import { api, convexQuery } from "@/lib/queries";
import { useSignIn } from "@/lib/session";

const LAYER_COPY: Record<
	"vc" | "director" | "officer",
	{ title: string; blurb: string }
> = {
	vc: {
		title: "Vice-Chancellor's office",
		blurb: "Reads the report, decides on what comes up.",
	},
	director: {
		title: "Director's office",
		blurb: "Sorts new concerns, chases late ones, keeps the record honest.",
	},
	officer: {
		title: "Unit staff",
		blurb: "Logs what they did today, and picks up what lands on their desk.",
	},
};

const LAYER_ORDER = ["vc", "director", "officer"] as const;

export function SignInPage() {
	const { data: roster } = useSuspenseQuery(
		convexQuery(api.session.roster, {}),
	);
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const signIn = useSignIn();

	async function choose(staffId: Id<"staff">) {
		setBusy(staffId);
		setError(null);
		try {
			await signIn(staffId);
		} catch (cause) {
			setError(errorText(cause));
		} finally {
			setBusy(null);
		}
	}

	return (
		<div className="min-h-[100dvh] bg-surface">
			<div className="mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col px-5 py-8 md:px-8">
				<header className="flex flex-wrap items-center justify-between gap-4">
					<div className="flex items-center gap-3">
						<img
							src="/pau-logo.png"
							alt="Pan-Atlantic University"
							className="h-11 w-auto"
						/>
						<span className="flex flex-col leading-tight">
							<span className="text-sm font-semibold tracking-tight text-ink">
								Student Experience Framework
							</span>
							<span className="text-xs text-muted">
								Pan-Atlantic University, Student Affairs
							</span>
						</span>
					</div>
					<Badge tone="accent">Pilot</Badge>
				</header>

				<div className="mt-10 max-w-2xl">
					<h1 className="text-2xl font-semibold tracking-tight text-ink md:text-3xl">
						Who are you today?
					</h1>
					<p className="mt-2 text-sm text-muted">
						Choose the person whose desk you are sitting at. Everything you
						record is written under that name, and the platform only shows them
						what their office is allowed to see.
					</p>
				</div>

				<div className="mt-8 flex flex-1 flex-col gap-8">
					{LAYER_ORDER.map((layer) => {
						const members = roster.filter((member) => member.layer === layer);
						if (members.length === 0) return null;
						return (
							<section key={layer} className="flex flex-col gap-3">
								<div className="flex items-baseline gap-3">
									<h2 className="text-sm font-semibold text-ink">
										{LAYER_COPY[layer].title}
									</h2>
									<p className="text-xs text-muted">
										{LAYER_COPY[layer].blurb}
									</p>
								</div>
								<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
									{members.map((member) => (
										<button
											key={member._id}
											type="button"
											disabled={busy !== null}
											onClick={() => choose(member._id)}
											className={cx(
												"group flex items-start gap-3 rounded-panel border border-border bg-panel px-4 py-3 text-left shadow-panel transition-colors duration-150",
												"hover:border-accent hover:bg-accent-soft/40 disabled:opacity-60",
											)}
										>
											<UserCircle
												size={26}
												className="mt-0.5 shrink-0 text-accent"
												weight="duotone"
											/>
											<span className="min-w-0">
												<span className="block truncate text-sm font-medium text-ink">
													{member.fullName}
												</span>
												<span className="block truncate text-xs text-muted">
													{member.title}
												</span>
											</span>
										</button>
									))}
								</div>
							</section>
						);
					})}
				</div>

				{error ? (
					<p className="mt-6 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
						{error}
					</p>
				) : null}

				<footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
					<p className="max-w-xl text-xs text-muted">
						This is a stand-in for Microsoft sign-in, so the office can try
						every role before the real one is connected. Anyone with the link
						can still pick any name, so keep it inside the team until real
						sign-in is on.
					</p>
					<p className="flex items-center gap-1.5 text-xs text-faint">
						<SignIn size={14} />
						<SignOut size={14} />
						Session lasts 14 days on this device
					</p>
				</footer>
			</div>
		</div>
	);
}
