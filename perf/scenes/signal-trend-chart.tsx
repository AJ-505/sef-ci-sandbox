import { SignalTrendChart } from "@/design-system/charts";
import type { TrendPoint } from "@/design-system/charts";

const MONTHS = [
	"2025-01",
	"2025-02",
	"2025-03",
	"2025-04",
	"2025-05",
	"2025-06",
	"2025-07",
	"2025-08",
	"2025-09",
	"2025-10",
	"2025-11",
	"2025-12",
];

const SERIES: Array<Omit<TrendPoint, "month">> = [
	{
		academic: 42,
		engagement: 18,
		wellbeing: 12,
		support: 9,
		financial: 6,
		residence: 11,
		co_curricular: 7,
	},
	{
		academic: 48,
		engagement: 22,
		wellbeing: 14,
		support: 11,
		financial: 9,
		residence: 13,
		co_curricular: 8,
	},
	{
		academic: 39,
		engagement: 26,
		wellbeing: 17,
		support: 14,
		financial: 11,
		residence: 12,
		co_curricular: 10,
	},
	{
		academic: 55,
		engagement: 24,
		wellbeing: 15,
		support: 12,
		financial: 14,
		residence: 16,
		co_curricular: 12,
	},
	{
		academic: 61,
		engagement: 29,
		wellbeing: 19,
		support: 16,
		financial: 12,
		residence: 18,
		co_curricular: 14,
	},
	{
		academic: 58,
		engagement: 33,
		wellbeing: 22,
		support: 18,
		financial: 17,
		residence: 15,
		co_curricular: 16,
	},
	{
		academic: 52,
		engagement: 31,
		wellbeing: 25,
		support: 21,
		financial: 19,
		residence: 20,
		co_curricular: 18,
	},
	{
		academic: 66,
		engagement: 36,
		wellbeing: 23,
		support: 19,
		financial: 22,
		residence: 24,
		co_curricular: 21,
	},
	{
		academic: 72,
		engagement: 40,
		wellbeing: 28,
		support: 24,
		financial: 20,
		residence: 26,
		co_curricular: 25,
	},
	{
		academic: 69,
		engagement: 44,
		wellbeing: 31,
		support: 27,
		financial: 25,
		residence: 29,
		co_curricular: 28,
	},
	{
		academic: 78,
		engagement: 47,
		wellbeing: 34,
		support: 29,
		financial: 28,
		residence: 31,
		co_curricular: 30,
	},
	{
		academic: 84,
		engagement: 51,
		wellbeing: 37,
		support: 32,
		financial: 31,
		residence: 35,
		co_curricular: 34,
	},
];

const FIXTURE: TrendPoint[] = MONTHS.map((month, index) => ({
	month,
	...SERIES[index],
}));

export function SignalTrendChartScene() {
	return (
		<div className="flex h-full w-full flex-col gap-4 bg-surface p-8">
			<header>
				<p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
					Signals
				</p>
				<h1 className="text-xl font-semibold text-ink">
					Trend by domain, 12 months
				</h1>
			</header>
			<div
				data-perf-chart
				className="w-full max-w-4xl rounded-panel border border-border bg-panel p-4 shadow-raised"
			>
				<SignalTrendChart data={FIXTURE} />
			</div>
		</div>
	);
}
