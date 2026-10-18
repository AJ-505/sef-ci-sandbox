import { createFileRoute } from "@tanstack/react-router";
import { LogPage } from "@/capture/LogPage";

export const Route = createFileRoute("/log")({ component: LogPage });
