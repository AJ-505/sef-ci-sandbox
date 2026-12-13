import { createFileRoute } from "@tanstack/react-router";
import { idParam } from "@/lib/params";
import { touchpointSearch } from "@/lib/touchpoints";
import { StudentJourneyPage } from "@/students/JourneyPage";

export const Route = createFileRoute("/students/$studentId")({
	params: idParam("studentId", "students"),
	validateSearch: touchpointSearch,
	component: StudentJourneyPage,
});
