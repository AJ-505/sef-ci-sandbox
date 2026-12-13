import { createFileRoute } from "@tanstack/react-router";
import { touchpointSearch } from "@/lib/touchpoints";
import { PulsePage } from "@/overview/PulsePage";

export const Route = createFileRoute("/")({
	validateSearch: touchpointSearch,
	component: PulsePage,
});
