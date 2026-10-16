import { useSuspenseQuery } from "@tanstack/react-query";
import type { FunctionReturnType } from "convex/server";
import { createContext, useContext, useSyncExternalStore } from "react";
import { api, convexQuery } from "@/lib/queries";

const STORAGE_KEY = "sef-viewer";
const listeners = new Set<() => void>();

export type Staff = FunctionReturnType<typeof api.issues.staff>[number];

type ViewerValue = {
	viewer: Staff;
	staff: Array<Staff>;
	setViewer: (id: string) => void;
};

const ViewerContext = createContext<ViewerValue | null>(null);

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function readStored() {
	try {
		return localStorage.getItem(STORAGE_KEY);
	} catch {
		return null;
	}
}

function store(id: string) {
	try {
		localStorage.setItem(STORAGE_KEY, id);
	} catch {}
	for (const listener of listeners) listener();
}

export function ViewerProvider({ children }: { children: React.ReactNode }) {
	const { data: staff } = useSuspenseQuery(convexQuery(api.issues.staff, {}));
	const storedId = useSyncExternalStore(subscribe, readStored, () => null);
	const fallback =
		staff.find((member) => member.layer === "director") ?? staff[0];
	const viewer =
		staff.find((member) => member._id === storedId) ?? fallback ?? null;

	if (!viewer)
		return (
			<div className="flex min-h-svh items-center justify-center p-6 text-center">
				<div className="max-w-md">
					<h1 className="text-lg font-semibold text-ink">
						No staff records yet
					</h1>
					<p className="mt-2 text-sm text-muted">
						Ask the technical team to load the Student Affairs team list. Then
						load this page again.
					</p>
				</div>
			</div>
		);

	return (
		<ViewerContext.Provider value={{ viewer, staff, setViewer: store }}>
			{children}
		</ViewerContext.Provider>
	);
}

export function useViewer(): ViewerValue {
	const value = useContext(ViewerContext);
	if (!value) throw new Error("No staff records yet. Seed staff first.");
	return value;
}

export function firstName(fullName: string) {
	const parts = fullName.replace(/^(Prof|Dr|Mrs|Mr|Ms)\.\s+/, "").split(" ");
	return parts[0];
}
