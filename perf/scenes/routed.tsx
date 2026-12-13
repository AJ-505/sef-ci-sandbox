import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import type { ComponentType } from "react";

export function routed(Scene: ComponentType): ComponentType {
	const router = createRouter({
		routeTree: createRootRoute({ component: () => <Scene /> }),
		history: createMemoryHistory({ initialEntries: ["/"] }),
	});
	return function Routed() {
		return <RouterProvider router={router} />;
	};
}
