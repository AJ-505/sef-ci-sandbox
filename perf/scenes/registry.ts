import type { ComponentType } from "react";
import { CareersScene } from "./careers";
import { ControlJankScene } from "./control-jank";
import { ControlSmoothScene } from "./control-smooth";
import { DeckScene } from "./deck";
import { JourneyScene } from "./journey";
import { OrbitScene } from "./orbit";
import { SignalTrendChartScene } from "./signal-trend-chart";

export const SCENES: Record<string, ComponentType> = {
	"control-smooth": ControlSmoothScene,
	"control-jank": ControlJankScene,
	"signal-trend-chart": SignalTrendChartScene,
	"orbit-hover": OrbitScene,
	"orbit-zoom": OrbitScene,
	"theme-reveal": DeckScene,
	"dock-peek": DeckScene,
	"board-scroll": DeckScene,
	"palette-search": DeckScene,
	"journey-hover": JourneyScene,
	"journey-open": JourneyScene,
	"careers-board": CareersScene,
};
