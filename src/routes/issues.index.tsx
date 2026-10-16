import { createFileRoute } from "@tanstack/react-router";
import { IssuesPage, parseIssueSearch } from "@/issues/IssuesPage";

export const Route = createFileRoute("/issues/")({
	validateSearch: parseIssueSearch,
	component: IssuesPage,
});
