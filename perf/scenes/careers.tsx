import { useState } from "react";
import { CareersBoard } from "@/careers/CareersPage";
import { ThemeProvider } from "@/lib/theme";
import { DeckFrame } from "@/shell/Deck";
import { careersFixture } from "../fixtures/careers";
import { routed } from "./routed";

const CAREERS = careersFixture();

export const CareersScene = routed(function CareersScene() {
	const [round, setRound] = useState(0);
	return (
		<ThemeProvider>
			<div data-perf-careers>
				<button type="button" data-perf-remount onClick={() => setRound((value) => value + 1)} className="fixed top-2 left-2 z-50">
					Again
				</button>
				<DeckFrame profile={null} dock={null} palette={null}>
					<CareersBoard key={round} careers={CAREERS} />
				</DeckFrame>
			</div>
		</ThemeProvider>
	);
});
