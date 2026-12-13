import { ThemeProvider } from "@/lib/theme";
import { CareersPulse, Watchlist } from "@/overview/PulsePage";
import { DeckFrame } from "@/shell/Deck";
import { DockTabs } from "@/shell/Dock";
import { PaletteDialog } from "@/shell/Palette";
import { Scene } from "@/shell/scenes";
import { paletteOpen, useStore } from "@/shell/store";
import { corpusFixture } from "../fixtures/corpus";
import { pulseFixture } from "../fixtures/pulse";
import { LocalPulseHero } from "./orbit";
import { routed } from "./routed";

const PULSE = pulseFixture();
const CORPUS = corpusFixture();
const COUNTS = { desk: 7, unread: 3 };

function FixturePalette() {
	const open = useStore(paletteOpen);
	return <PaletteDialog open={open} corpus={CORPUS} pending={false} onRun={() => {}} />;
}

export const DeckScene = routed(function DeckScene() {
	return (
		<ThemeProvider>
			<div data-perf-deck>
				<DeckFrame profile={null} dock={<DockTabs counts={COUNTS} />} palette={<FixturePalette />}>
					<Scene id="pulse" title="Pulse">
						<LocalPulseHero />
					</Scene>
					<Scene id="careers" title="Careers" className="px-5 pb-10 md:px-8">
						<CareersPulse pulse={PULSE} />
					</Scene>
					<Scene id="watch" title="Students to watch" className="px-5 pb-10 md:px-8">
						<Watchlist pulse={PULSE} />
					</Scene>
				</DeckFrame>
			</div>
		</ThemeProvider>
	);
});
