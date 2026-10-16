import { createFileRoute } from "@tanstack/react-router";
import { IssueDetailPage } from "@/issues/IssueDetailPage";

export const Route = createFileRoute("/issues/$alertId")({
	component: IssueDetailPage,
});
