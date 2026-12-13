import { useEffect } from "react";
import { paletteOpen } from "@/shell/store";

export function isTyping(target: EventTarget | null): boolean {
	const element = target as HTMLElement | null;
	if (!element?.closest) return false;
	return Boolean(element.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']"));
}

export function useCycleKeys<T>(order: readonly T[], current: T | null, onChange: (next: T | null) => void) {
	useEffect(() => {
		if (current === null) return;
		const onKey = (event: KeyboardEvent) => {
			if (paletteOpen.get() || event.defaultPrevented || isTyping(event.target)) return;
			const at = order.indexOf(current);
			if (event.key === "Escape") onChange(null);
			else if (event.key === "ArrowRight") onChange(order[(at + 1) % order.length]);
			else if (event.key === "ArrowLeft") onChange(order[(at - 1 + order.length) % order.length]);
			else return;
			event.preventDefault();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [order, current, onChange]);
}
