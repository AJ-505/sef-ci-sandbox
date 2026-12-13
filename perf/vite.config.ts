import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const perfDirectory = fileURLToPath(new URL(".", import.meta.url));
const appDirectory = fileURLToPath(new URL("..", import.meta.url));

const alias = [
	{ find: /^@\/(.*)$/, replacement: `${appDirectory}src/$1` },
	{ find: /^@convex\/(.*)$/, replacement: `${appDirectory}convex/$1` },
];

export default defineConfig({
	root: `${perfDirectory}harness`,
	base: "./",
	plugins: [viteReact(), tailwindcss()],
	resolve: { alias },
	build: {
		outDir: `${perfDirectory}dist`,
		emptyOutDir: true,
		target: "chrome120",
	},
});
