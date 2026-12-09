import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deriveArchitecture, writeModel } from "../docs/architecture.model.ts";

const root = new URL("..", import.meta.url).pathname;
const PAGE = join(root, "docs/architecture.html");

function files(dir: string, keep: (name: string) => boolean): Record<string, string> {
	return Object.fromEntries(
		readdirSync(join(root, dir), { recursive: true })
			.map(String)
			.filter(keep)
			.map((name) => [`${dir}/${name}`, readFileSync(join(root, dir, name), "utf8")]),
	);
}

const derived = deriveArchitecture({
	convex: files("convex", (name) => !name.includes("/") && name.endsWith(".ts")),
	screens: files("src", (name) => /\.(ts|tsx)$/.test(name) && !name.startsWith("routes/")),
	routes: files("src/routes", (name) => name.endsWith(".tsx")),
});

if (process.argv.includes("--print")) {
	console.log(JSON.stringify(derived, null, 2));
} else {
	writeFileSync(PAGE, writeModel(readFileSync(PAGE, "utf8"), "derived", derived));
	console.log(`Wrote ${derived.modules.length} modules, ${derived.areas.length} screens and ${derived.tables.length} tables to docs/architecture.html`);
}
