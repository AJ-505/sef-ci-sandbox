import { createFileRoute } from "@tanstack/react-router";
import { StudentLifeHubPage } from "@/student-life/StudentLifeHubPage";

export const Route = createFileRoute("/student-life")({
	component: StudentLifeHubPage,
});
