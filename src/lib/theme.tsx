import { createContext, useCallback, useContext } from "react";

type Theme = "light" | "dark";
const STORAGE_KEY = "sef-theme";

interface ThemeValue {
	toggle: () => void;
}

const ThemeContext = createContext<ThemeValue>({ toggle: () => {} });

function current(): Theme {
	return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function apply(theme: Theme) {
	const root = document.documentElement;
	root.classList.toggle("dark", theme === "dark");
	root.dataset.theme = theme;
	try {
		localStorage.setItem(STORAGE_KEY, theme);
	} catch {
		// storage unavailable; the theme still applies for this session
	}
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
	const toggle = useCallback(
		() => apply(current() === "dark" ? "light" : "dark"),
		[],
	);

	return (
		<ThemeContext.Provider value={{ toggle }}>{children}</ThemeContext.Provider>
	);
}

export function useTheme(): ThemeValue {
	return useContext(ThemeContext);
}
