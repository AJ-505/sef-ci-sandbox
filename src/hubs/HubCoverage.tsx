import type { TouchpointKey } from "@convex/constants";
import { TOUCHPOINT_LABELS } from "@convex/constants";
import { ArrowRight, NotePencil } from "@phosphor-icons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
	Button,
	EmptyState,
	Panel,
	PanelBody,
	PanelHeader,
} from "@/design-system/ui";
import { formatNumber, relativeTime } from "@/lib/format";
import { api, convexQuery } from "@/lib/queries";
import { useActor } from "@/lib/session";

/**
 * Every hub answers the same question: how many students have we actually
 * seen here, and how recently. The numbers come from recorded contacts, not
 * from the hub's own tables, so the hub cannot flatter itself.
 */
export function HubCoverage({
	sources,
	title,
	description,
	recordCategory,
}: {
	sources: TouchpointKey[];
	title: string;
	description: string;
	recordCategory: string;
}) {
	const { token } = useActor();
	const { data } = useSuspenseQuery(
		convexQuery(api.analytics.touchpointCoverage, { token, sources }),
	);

	const totalContacts = data.reduce((sum, row) => sum + row.contacts, 0);

	return (
		<Panel>
			<PanelHeader
				title={title}
				description={description}
				action={
					<Link to="/log" search={{ mode: "log", category: recordCategory }}>
						<Button variant="primary" size="sm">
							<NotePencil size={13} />
							Record a contact
						</Button>
					</Link>
				}
			/>
			<PanelBody className="flex flex-col gap-3 pt-1">
				{totalContacts === 0 ? (
					<EmptyState
						title="No contacts recorded yet"
						description="Use Record a contact the moment you meet a student. That is what fills this table."
					/>
				) : (
					<table className="w-full text-left text-sm">
						<thead>
							<tr className="border-b border-border text-[11px] tracking-wide text-muted uppercase">
								<th className="py-2 pr-3 font-medium">Where</th>
								<th className="py-2 pr-3 text-right font-medium">Contacts</th>
								<th className="py-2 pr-3 text-right font-medium">Students</th>
								<th className="py-2 pr-3 text-right font-medium">
									Last 30 days
								</th>
								<th className="py-2 text-right font-medium">Last seen</th>
							</tr>
						</thead>
						<tbody>
							{data.map((row) => (
								<tr key={row.source} className="border-b border-border/60">
									<td className="py-2 pr-3 text-ink-soft">
										{TOUCHPOINT_LABELS[row.source]}
									</td>
									<td className="numeric py-2 pr-3 text-right text-ink-soft">
										{formatNumber(row.contacts)}
									</td>
									<td className="numeric py-2 pr-3 text-right text-ink-soft">
										{formatNumber(row.students)}
									</td>
									<td className="numeric py-2 pr-3 text-right text-ink-soft">
										{formatNumber(row.last30Days)}
									</td>
									<td className="py-2 text-right text-[11px] text-muted">
										{row.lastAt ? relativeTime(row.lastAt) : "Never"}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				)}
				<p className="flex items-center gap-1.5 text-[11px] text-muted">
					<ArrowRight size={12} />
					Participation recorded here becomes a record on the student, and it
					shows up in the period report.
				</p>
			</PanelBody>
		</Panel>
	);
}
