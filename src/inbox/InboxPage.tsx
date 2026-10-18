import { useConvexMutation } from "@convex-dev/react-query";
import {
	Bell,
	CheckCircle,
	ClockCounterClockwise,
	Tray,
} from "@phosphor-icons/react";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
	Badge,
	Button,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
} from "@/design-system/ui";
import { errorText } from "@/lib/errors";
import { relativeTime } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { useActor } from "@/lib/session";
import { PageBody, PageHeader } from "@/shell/AppShell";

const KIND_WORDS: Record<string, string> = {
	concern_received: "New concern",
	concern_picked_up: "Picked up",
	concern_resolved: "Closed",
	concern_decided: "Decision",
	concern_returned: "Sent up",
	watch_list: "Watch list",
	source_synced: "Source synced",
};

export function InboxPage() {
	const { token } = useActor();
	const { data: items } = useSuspenseQuery(
		convexQuery(api.inbox.list, { token }),
	);
	const markAll = useMutation({
		mutationFn: useConvexMutation(api.inbox.markAllRead),
	});
	const markOne = useMutation({
		mutationFn: useConvexMutation(api.inbox.markRead),
	});

	const unread = items.filter((item) => item.readAt === null);

	return (
		<>
			<PageHeader
				title="What came back"
				description="Every concern you raised, and every step the office took on it. Nothing disappears."
				actions={
					unread.length > 0 ? (
						<Button
							variant="outline"
							disabled={markAll.isPending}
							onClick={() => markAll.mutate({ token })}
						>
							Mark all read ({unread.length})
						</Button>
					) : null
				}
			/>
			<PageBody className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_20rem]">
				<Panel>
					<PanelHeader
						title="Recent messages"
						description={
							items.length === 0
								? "Nothing yet."
								: `${items.length} message${items.length === 1 ? "" : "s"}, ${unread.length} unread.`
						}
					/>
					<PanelBody className="flex flex-col gap-2">
						{items.length === 0 ? (
							<EmptyState
								icon={<Tray size={22} />}
								title="Nothing has come back yet"
								description="Raise a concern from the Record screen. When it is picked up, closed or decided, the answer lands here."
							/>
						) : (
							items.map((item) => (
								<div
									key={item._id}
									className={`flex flex-col gap-2 rounded-md border px-3 py-3 ${
										item.readAt === null
											? "border-accent bg-accent-soft/40"
											: "border-border bg-panel"
									}`}
								>
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div className="flex items-center gap-2">
											<Badge tone={item.readAt === null ? "accent" : "neutral"}>
												{KIND_WORDS[item.kind] ?? item.kind}
											</Badge>
											<span className="text-sm font-medium text-ink">
												{item.title}
											</span>
										</div>
										<span className="flex items-center gap-1 text-[11px] text-muted">
											<ClockCounterClockwise size={12} />
											{relativeTime(item.createdAt)}
										</span>
									</div>
									{item.body ? (
										<p className="text-xs text-ink-soft">{item.body}</p>
									) : null}
									<div className="flex items-center gap-2">
										{item.alertId ? (
											<Link
												to="/issues/$alertId"
												params={{ alertId: item.alertId }}
												className="text-xs font-medium text-accent hover:underline"
											>
												Open the issue
											</Link>
										) : null}
										{item.readAt === null ? (
											<Button
												variant="ghost"
												size="sm"
												disabled={markOne.isPending}
												onClick={() =>
													markOne.mutate({ token, ids: [item._id] })
												}
											>
												<CheckCircle size={13} /> Mark read
											</Button>
										) : null}
									</div>
								</div>
							))
						)}
						{markAll.error || markOne.error ? (
							<p className="text-xs text-risk-critical">
								{errorText(markAll.error ?? markOne.error)}
							</p>
						) : null}
					</PanelBody>
				</Panel>

				<div className="flex flex-col gap-5">
					<Panel>
						<PanelHeader title="Why this exists" />
						<PanelBody className="flex flex-col gap-2 text-xs text-muted">
							<p className="flex items-center gap-1.5 text-ink-soft">
								<Bell size={13} /> The person who noticed is told what happened.
							</p>
							<p>
								Without this, staff stop reporting. With it, the record keeps
								itself clean and the office can show that every concern was
								answered.
							</p>
						</PanelBody>
					</Panel>
				</div>
			</PageBody>
		</>
	);
}
