import { createFileRoute } from "@tanstack/react-router";
import { TouchpointPage } from "@/touchpoints/TouchpointPage";

export const Route = createFileRoute("/touchpoints/$source")({
	component: TouchpointPage,
});
