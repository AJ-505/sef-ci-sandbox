import type { ConvexQueryClient } from "@convex-dev/react-query";
import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	HeadContent,
	Scripts,
} from "@tanstack/react-router";
import { ConvexProvider } from "convex/react";
import { ThemeProvider } from "@/lib/theme";
import { ViewerProvider } from "@/lib/viewer";
import { AppShell } from "@/shell/AppShell";
import appCss from "@/styles.css?url";

interface RouterContext {
	queryClient: QueryClient;
	convexQueryClient: ConvexQueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: "Student Experience Framework | Pan-Atlantic University" },
			{
				name: "description",
				content:
					"Pan-Atlantic University student affairs platform. One record for every student journey, from admission to graduation.",
			},
		],
		links: [
			{ rel: "stylesheet", href: appCss },
			{ rel: "icon", type: "image/png", href: "/pau-logo.png" },
		],
	}),
	shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
	const { convexQueryClient } = Route.useRouteContext();

	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
				<script src="/theme.js" />
			</head>
			<body>
				<div id="boot" />
				<ConvexProvider client={convexQueryClient.convexClient}>
					<ThemeProvider>
						<ViewerProvider>
							<AppShell>{children}</AppShell>
						</ViewerProvider>
					</ThemeProvider>
				</ConvexProvider>
				<Scripts />
			</body>
		</html>
	);
}
