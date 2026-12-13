import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from "react";

type Theme = "light" | "dark";
type Origin = { x: number; y: number };
const STORAGE_KEY = "sef-theme";
const SPREAD_MS = 420;
const SETTLE_MS = 320;
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

interface ThemeValue {
	theme: Theme;
	toggle: (origin?: Origin) => void;
}

const ThemeContext = createContext<ThemeValue>({
	theme: "light",
	toggle: () => {},
});

function current(): Theme {
	return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function apply(theme: Theme) {
	const root = document.documentElement;
	root.classList.toggle("dark", theme === "dark");
	root.dataset.theme = theme;
	try {
		localStorage.setItem(STORAGE_KEY, theme);
	} catch {}
}

let revealing = false;

function nextPaint(): Promise<void> {
	return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

function spill(theme: Theme, origin: Origin): HTMLDivElement {
	const reach = Math.ceil(
		Math.hypot(Math.max(origin.x, window.innerWidth - origin.x), Math.max(origin.y, window.innerHeight - origin.y)),
	);
	const ink = document.createElement("div");
	ink.className = "theme-ink";
	ink.dataset.to = theme;
	Object.assign(ink.style, {
		left: `${origin.x - reach}px`,
		top: `${origin.y - reach}px`,
		width: `${reach * 2}px`,
		height: `${reach * 2}px`,
	});
	document.body.append(ink);
	return ink;
}

async function reveal(theme: Theme, origin: Origin) {
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		apply(theme);
		return;
	}
	revealing = true;
	const ink = spill(theme, origin);
	try {
		await ink.animate({ transform: ["scale(0)", "scale(1)"] }, { duration: SPREAD_MS, easing: EASE }).finished;
		apply(theme);
		await nextPaint();
		await ink.animate({ opacity: [1, 0] }, { duration: SETTLE_MS, easing: "ease-out", fill: "forwards" }).finished;
	} finally {
		if (current() !== theme) apply(theme);
		ink.remove();
		revealing = false;
	}
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
	const [theme, setTheme] = useState<Theme>("light");

	useEffect(() => setTheme(current()), []);

	const toggle = useCallback((origin?: Origin) => {
		if (revealing) return;
		const next = current() === "dark" ? "light" : "dark";
		void reveal(next, origin ?? { x: window.innerWidth - 80, y: 24 });
		setTheme(next);
	}, []);

	const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
	return useContext(ThemeContext);
}
