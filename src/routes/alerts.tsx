import { createFileRoute } from "@tanstack/react-router";
import { AlertsPage } from "@/alerts/AlertsPage";

export const Route = createFileRoute("/alerts")({ component: AlertsPage });
