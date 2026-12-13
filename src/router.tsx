import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { getContext } from "./integrations/tanstack-query/root-provider";
import { routeTree } from "./routeTree.gen";
import { BoardPending } from "./shell/Deck";
import { transitionTypes } from "./shell/nav";
import { ErrorPage, NotFoundPage } from "./shell/RouteStates";

export function getRouter() {
	const context = getContext();

	const router = createTanStackRouter({
		routeTree,
		context,
		scrollRestoration: true,
		scrollToTopSelectors: ["#board"],
		defaultViewTransition: { types: transitionTypes },
		defaultPendingComponent: BoardPending,
		defaultPreload: "intent",
		defaultPreloadStaleTime: 0,
		defaultNotFoundComponent: NotFoundPage,
		defaultErrorComponent: ErrorPage,
	});

	setupRouterSsrQueryIntegration({ router, queryClient: context.queryClient });

	return router;
}

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
