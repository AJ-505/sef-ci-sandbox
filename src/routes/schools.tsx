import { createFileRoute } from "@tanstack/react-router";
import { SchoolsPage } from "@/schools/SchoolsPage";

export const Route = createFileRoute("/schools")({ component: SchoolsPage });
