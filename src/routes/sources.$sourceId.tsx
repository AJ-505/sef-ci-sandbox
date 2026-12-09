import { createFileRoute } from "@tanstack/react-router";
import { idParam } from "@/lib/params";
import { SourceDetailPage } from "@/sources/SourceDetailPage";

export const Route = createFileRoute("/sources/$sourceId")({
	params: idParam("sourceId", "dataSources"),
	component: SourceDetailPage,
});
