import { createFileRoute } from "@tanstack/react-router";
import { AssignmentPage } from "@/assignment/AssignmentPage";

export const Route = createFileRoute("/assignment")({
	component: AssignmentPage,
});
