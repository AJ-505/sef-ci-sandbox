import { createFileRoute } from "@tanstack/react-router";
import { LogPage } from "@/capture/LogPage";

export const Route = createFileRoute("/log")({
	validateSearch: (search: Record<string, unknown>) => {
		const next: { mode?: "log" | "concern"; category?: string } = {};
		if (search.mode === "concern") next.mode = "concern";
		else if (search.mode === "log") next.mode = "log";
		if (typeof search.category === "string") next.category = search.category;
		return next;
	},
	component: LogPage,
});
