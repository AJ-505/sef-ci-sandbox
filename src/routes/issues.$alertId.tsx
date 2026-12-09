import { createFileRoute } from "@tanstack/react-router";
import { IssueDetailPage } from "@/issues/IssueDetailPage";
import { idParam } from "@/lib/params";

export const Route = createFileRoute("/issues/$alertId")({
	params: idParam("alertId", "alerts"),
	component: IssueDetailPage,
});
