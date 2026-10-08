import { createFileRoute } from "@tanstack/react-router";
import { AnalyticsPage } from "@/analytics/AnalyticsPage";

export const Route = createFileRoute("/analytics")({
	component: AnalyticsPage,
});
