const PUBLIC_BUILDERS = /^export const (\w+) = (staffQuery|staffMutation|staffAction|query|mutation|action)\(/gm;
const INTERNAL_BUILDERS = /^export const (\w+) = (internalQuery|internalMutation|internalAction|httpAction)\(/gm;
const OFFICE_ONLY = /^export const (\w+) = staff(?:Query|Mutation|Action)\(\{\s*office: '(\w+)'/gm;
const NOT_SCREENS = new Set(["design-system", "integrations", "routes"]);

type Files = Record<string, string>;

export interface ModuleShape {
	id: string;
	publicFunctions: string[];
	internalFunctions: string[];
	officeOnly: Array<{ name: string; office: string }>;
	uses: string[];
	reads: string[];
	writes: string[];
}

export interface AreaShape {
	id: string;
	routes: string[];
	calls: string[];
}

export interface Architecture {
	tables: string[];
	modules: ModuleShape[];
	areas: AreaShape[];
}

function sorted(values: Iterable<string>): string[] {
	return [...new Set(values)].sort();
}

function matches(text: string, pattern: RegExp, group = 1): string[] {
	return [...text.matchAll(pattern)].map((match) => match[group]);
}

function convexModule(path: string): string {
	return path.replace(/^.*convex\//, "").replace(/\.ts$/, "");
}

function screenArea(path: string): string | null {
	const folder = path.replace(/^.*src\//, "").split("/")[0];
	if (folder === "lib") return "shell";
	if (NOT_SCREENS.has(folder) || folder.includes(".")) return null;
	return folder;
}

function tablesIn(schema: string): string[] {
	return sorted(matches(schema, /^ {2}(\w+): defineTable\(/gm));
}

function moduleOf(path: string, text: string, tables: string[]): ModuleShape {
	const known = new Set(tables);
	const own = convexModule(path);
	const calls = matches(text, /\b(?:api|internal)\.(\w+)\.\w+/g);
	return {
		id: own,
		publicFunctions: sorted(matches(text, PUBLIC_BUILDERS)),
		internalFunctions: sorted(matches(text, INTERNAL_BUILDERS)),
		officeOnly: [...text.matchAll(OFFICE_ONLY)]
			.map(([, name, office]) => ({ name: name ?? "", office: office ?? "" }))
			.sort((a, b) => a.name.localeCompare(b.name)),
		uses: sorted([
			...matches(text, /from '\.\/([\w.]+)'/g),
			...matches(text, /from "\.\/([\w.]+)"/g),
			...calls,
		]).filter((id) => id !== own && !id.startsWith("_generated")),
		reads: sorted(matches(text, /\.query\(\s*['"](\w+)['"]/g)).filter((table) => known.has(table)),
		writes: sorted(matches(text, /\.insert\(\s*['"](\w+)['"]/g)).filter((table) => known.has(table)),
	};
}

function routesIn(routes: Files): Array<{ path: string; area: string }> {
	return Object.entries(routes).flatMap(([, text]) => {
		const path = text.match(/createFileRoute\("([^"]+)"\)/)?.[1];
		const component = text.match(/component: (\w+)/)?.[1];
		const page = component && text.match(new RegExp(`import \\{[^}]*\\b${component}\\b[^}]*\\} from "@\\/([\\w-]+)\\/`))?.[1];
		return path && page ? [{ path, area: page }] : [];
	});
}

export function deriveArchitecture({ convex, screens, routes }: { convex: Files; screens: Files; routes: Files }): Architecture {
	const schema = Object.entries(convex).find(([path]) => path.endsWith("convex/schema.ts"))?.[1];
	if (!schema) throw new Error("convex/schema.ts is missing");
	const tables = tablesIn(schema);
	const modules = Object.entries(convex)
		.filter(([path]) => !path.endsWith(".test.ts") && !path.includes("_generated"))
		.map(([path, text]) => moduleOf(path, text, tables))
		.sort((a, b) => a.id.localeCompare(b.id));

	const areas = new Map<string, AreaShape>();
	for (const [path, text] of Object.entries(screens)) {
		const area = screenArea(path);
		if (!area) continue;
		const entry = areas.get(area) ?? { id: area, routes: [], calls: [] };
		entry.calls.push(...matches(text, /\bapi\.(\w+\.\w+)/g));
		areas.set(area, entry);
	}
	for (const route of routesIn(routes)) areas.get(route.area)?.routes.push(route.path);

	return {
		tables,
		modules,
		areas: [...areas.values()]
			.map((area) => ({ id: area.id, routes: sorted(area.routes), calls: sorted(area.calls) }))
			.sort((a, b) => a.id.localeCompare(b.id)),
	};
}

export function readModel(page: string, id: string): unknown {
	const block = page.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`));
	if (!block) throw new Error(`docs/architecture.html has no ${id} block`);
	return JSON.parse(block[1]);
}

export function writeModel(page: string, id: string, value: unknown): string {
	const json = JSON.stringify(value, null, "\t").replaceAll("</", "<\\/");
	return page.replace(
		new RegExp(`(<script type="application/json" id="${id}">)[\\s\\S]*?(</script>)`),
		(_, open, close) => `${open}\n${json}\n${close}`,
	);
}
