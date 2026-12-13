import { useSyncExternalStore } from "react";

export type Store<T> = {
	get: () => T;
	set: (next: T) => void;
	subscribe: (listener: () => void) => () => void;
};

export function createStore<T>(initial: T): Store<T> {
	let value = initial;
	const listeners = new Set<() => void>();
	return {
		get: () => value,
		set: (next) => {
			if (Object.is(next, value)) return;
			value = next;
			for (const listener of listeners) listener();
		},
		subscribe: (listener) => {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
	};
}

export function useStore<T>(store: Store<T>): T {
	return useSyncExternalStore(store.subscribe, store.get, store.get);
}

export type DockMode = "shown" | "hidden" | "peek";

export const paletteOpen = createStore(false);
export const dockMode = createStore<DockMode>("shown");
export const moreOpen = createStore(false);
export const edgeNear = createStore<"left" | "right" | null>(null);
export const predictedTab = createStore(-1);
