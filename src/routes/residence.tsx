import { createFileRoute } from "@tanstack/react-router";
import { ResidenceHubPage } from "@/residence/ResidenceHubPage";

export const Route = createFileRoute("/residence")({
	component: ResidenceHubPage,
});
