import { createFileRoute } from "@tanstack/react-router";
import { idParam } from "@/lib/params";
import { StudentProfilePage } from "@/students/StudentProfilePage";

export const Route = createFileRoute("/students/$studentId")({
	params: idParam("studentId", "students"),
	component: StudentProfilePage,
});
