import type { TouchpointKey } from "@convex/constants";
import { useState } from "react";
import { ThemeProvider } from "@/lib/theme";
import { JourneyHero } from "@/students/JourneyPage";
import { journeyFixture } from "../fixtures/journey";
import { routed } from "./routed";

const JOURNEY = journeyFixture();
const DAY = Date.UTC(2026, 11, 12);

export const JourneyScene = routed(function JourneyScene() {
	const [open, setOpen] = useState<TouchpointKey | null>(null);
	return (
		<ThemeProvider>
			<div className="deck" data-perf-journey>
				<div className="board-frame">
					<div className="board">
						<JourneyHero journey={JOURNEY} day={DAY} open={open} onOpen={setOpen} />
					</div>
				</div>
			</div>
		</ThemeProvider>
	);
});
