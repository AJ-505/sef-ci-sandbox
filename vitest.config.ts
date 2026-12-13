import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: {
		environment: "edge-runtime",
		include: [
			"convex/**/*.test.ts",
			"src/**/*.test.ts",
			"docs/**/*.test.ts",
			"perf/**/*.test.ts",
		],
	},
});
