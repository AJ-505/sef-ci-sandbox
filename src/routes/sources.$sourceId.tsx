import { createFileRoute } from "@tanstack/react-router";
import { SourceDetailPage } from "@/sources/SourceDetailPage";

export const Route = createFileRoute("/sources/$sourceId")({
	component: SourceDetailPage,
});
