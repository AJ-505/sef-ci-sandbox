import { createFileRoute } from "@tanstack/react-router";
import { SupportPage } from "@/support/SupportPage";

export const Route = createFileRoute("/support")({ component: SupportPage });
