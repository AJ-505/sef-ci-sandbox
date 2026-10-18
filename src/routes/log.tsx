import { createFileRoute } from "@tanstack/react-router";
import { LogPage } from "@/capture/LogPage";

export const Route = createFileRoute("/log")({
	validateSearch: (search: Record<string, unknown>) => ({
		mode: search.mode === "concern" ? ("concern" as const) : ("log" as const),
		category: typeof search.category === "string" ? search.category : undefined,
	}),
	component: LogPage,
});
