import { createRoot } from "react-dom/client";
import "./harness.css";
import { SCENES } from "../scenes/registry";

const sceneName = new URLSearchParams(window.location.search).get("scene") ?? "";
const Scene = SCENES[sceneName];
const container = document.getElementById("root");

if (!container) {
	window.__perfError = "harness root element is missing";
} else if (!Scene) {
	window.__perfError = `unknown scene: ${sceneName || "(none)"}`;
	createRoot(container).render(
		<p style={{ padding: 24, fontFamily: "monospace" }}>
			unknown scene: {sceneName || "(none)"}
		</p>,
	);
} else {
	createRoot(container).render(<Scene />);
	requestAnimationFrame(() => {
		requestAnimationFrame(() => {
			window.__perfReady = true;
		});
	});
}
