import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useState,
} from "react";

type Theme = "light" | "dark";
const STORAGE_KEY = "sef-theme";

interface ThemeValue {
	theme: Theme;
	toggle: () => void;
}

const ThemeContext = createContext<ThemeValue>({
	theme: "light",
	toggle: () => {},
});

function readInitial(): Theme {
	if (typeof document === "undefined") return "light";
	const stored = document.documentElement.dataset.theme;
	return stored === "dark" ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
	const [theme, setTheme] = useState<Theme>(readInitial);

	useEffect(() => {
		const root = document.documentElement;
		root.classList.toggle("dark", theme === "dark");
		root.dataset.theme = theme;
		try {
			localStorage.setItem(STORAGE_KEY, theme);
		} catch {
			// storage unavailable; theme still applies for this session
		}
	}, [theme]);

	const toggle = useCallback(
		() => setTheme((current) => (current === "dark" ? "light" : "dark")),
		[],
	);

	return (
		<ThemeContext.Provider value={{ theme, toggle }}>
			{children}
		</ThemeContext.Provider>
	);
}

export function useTheme(): ThemeValue {
	return useContext(ThemeContext);
}
