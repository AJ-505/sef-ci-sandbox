import { createFileRoute } from "@tanstack/react-router";
import { TouchpointsPage } from "@/touchpoints/TouchpointsPage";

export const Route = createFileRoute("/touchpoints/")({
	component: TouchpointsPage,
});
