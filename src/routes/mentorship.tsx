import { createFileRoute } from "@tanstack/react-router";
import { MentorshipHubPage } from "@/mentorship/MentorshipHubPage";

export const Route = createFileRoute("/mentorship")({
	component: MentorshipHubPage,
});
