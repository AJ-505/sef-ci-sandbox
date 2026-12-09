import { describe, expect, it } from "vitest";
import { type Architecture, deriveArchitecture, readModel } from "./architecture.model.ts";
import page from "./architecture.html?raw";
import chart from "./statechart.html?raw";

const raw = (files: Record<string, unknown>) => files as Record<string, string>;
const convex = raw(import.meta.glob("../convex/*.ts", { eager: true, query: "?raw", import: "default" }));
const screens = raw(
	import.meta.glob(["../src/**/*.{ts,tsx}", "!../src/routes/**"], { eager: true, query: "?raw", import: "default" }),
);
const routes = raw(import.meta.glob("../src/routes/**/*.tsx", { eager: true, query: "?raw", import: "default" }));

type Static = {
	actors: Array<{ id: string; areas: string[]; modules: string[]; region?: string }>;
	areas: Record<string, { region?: string }>;
	roles: Array<{ id: string }>;
	modules: Record<string, { role: string; region?: string }>;
	tableGroups: Array<{ tables: string[] }>;
};

const derived = readModel(page, "derived") as Architecture;
const words = readModel(page, "static") as Static;
const regions = new Set((readModel(chart, "model") as { regions: Array<{ id: string }> }).regions.map((region) => region.id));
const sorted = (values: Iterable<string>) => [...values].sort();

describe("the architecture page", () => {
	it("draws the code as it is today", () => {
		const fresh = deriveArchitecture({ convex, screens, routes });
		expect(derived, "Run pnpm architecture to redraw docs/architecture.html").toEqual(fresh);
	});

	it("puts every route on a screen", () => {
		const drawn = derived.areas.flatMap((area) => area.routes);
		const files = Object.values(routes).flatMap((text) => {
			const path = text.match(/createFileRoute\("([^"]+)"\)/)?.[1];
			return path && /component:/.test(text) ? [path] : [];
		});
		expect(files.length).toBeGreaterThan(15);
		expect(sorted(drawn)).toEqual(sorted(files));
	});

	it("has words for every module and screen, and none for parts that are gone", () => {
		expect(sorted(Object.keys(words.modules))).toEqual(sorted(derived.modules.map((m) => m.id)));
		expect(sorted(Object.keys(words.areas))).toEqual(sorted(derived.areas.map((a) => a.id)));
		const roles = new Set(words.roles.map((role) => role.id));
		expect(Object.values(words.modules).filter((m) => !roles.has(m.role))).toEqual([]);
	});

	it("puts every table in exactly one group", () => {
		expect(sorted(words.tableGroups.flatMap((group) => group.tables))).toEqual(derived.tables);
	});

	it("links people and outside systems to parts that exist", () => {
		const areas = new Set(derived.areas.map((a) => a.id));
		const modules = new Set(derived.modules.map((m) => m.id));
		const broken = words.actors.flatMap((actor) => [
			...actor.areas.filter((id) => !areas.has(id)),
			...actor.modules.filter((id) => !modules.has(id)),
		]);
		expect(broken).toEqual([]);
	});

	it("opens state chart parts that exist", () => {
		const linked = [
			...words.actors.map((a) => a.region),
			...Object.values(words.areas).map((a) => a.region),
			...Object.values(words.modules).map((m) => m.region),
		].filter((id): id is string => Boolean(id));
		expect(linked.length).toBeGreaterThan(20);
		expect(linked.filter((id) => !regions.has(id))).toEqual([]);
	});
});

describe("every table", () => {
	it("is read by some module and gets rows from some module", () => {
		const read = new Set(derived.modules.flatMap((m) => m.reads));
		const written = new Set(derived.modules.flatMap((m) => m.writes));
		expect(derived.tables.filter((table) => !read.has(table))).toEqual([]);
		expect(derived.tables.filter((table) => !written.has(table))).toEqual([]);
	});
});
