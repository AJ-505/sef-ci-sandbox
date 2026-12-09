import { TOUCHPOINT_KEYS } from "@convex/constants";
import { createFileRoute } from "@tanstack/react-router";
import { keyParam } from "@/lib/params";
import { TouchpointPage } from "@/touchpoints/TouchpointPage";

export const Route = createFileRoute("/touchpoints/$source")({
	params: keyParam("source", TOUCHPOINT_KEYS),
	component: TouchpointPage,
});
