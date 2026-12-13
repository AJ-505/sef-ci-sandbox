import type { TouchpointKey } from "@convex/constants";
import { useState } from "react";
import { ThemeProvider } from "@/lib/theme";
import { PulseHero } from "@/overview/PulsePage";
import { pulseFixture } from "../fixtures/pulse";
import { routed } from "./routed";

const PULSE = pulseFixture();

export function LocalPulseHero() {
	const [focus, setFocus] = useState<TouchpointKey | null>(null);
	return <PulseHero pulse={PULSE} name="Chidi" focus={focus} onFocus={setFocus} />;
}

export const OrbitScene = routed(function OrbitScene() {
	return (
		<ThemeProvider>
			<div className="deck" data-perf-orbit>
				<div className="board-frame">
					<div className="board">
						<LocalPulseHero />
					</div>
				</div>
			</div>
		</ThemeProvider>
	);
});
