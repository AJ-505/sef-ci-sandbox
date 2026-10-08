import { createFileRoute } from "@tanstack/react-router";
import { StudentProfilePage } from "@/students/StudentProfilePage";

export const Route = createFileRoute("/students/$studentId")({
	component: StudentProfilePage,
});
