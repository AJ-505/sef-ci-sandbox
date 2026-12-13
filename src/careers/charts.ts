export const PLOT = { width: 640, height: 250, left: 34, right: 18, top: 16, bottom: 30, inset: 28 };

export type YearPoint = { year: number; average: number; expected: number };

export type Trajectory = {
	grid: Array<{ value: number; y: number }>;
	actual: string;
	area: string;
	expected: string;
	years: Array<{ year: number; x: number; actual: number; expected: number; ahead: boolean }>;
};

export function domain(values: number[]): [number, number] {
	const low = Math.max(0, Math.floor((Math.min(...values) - 6) / 10) * 10);
	const high = Math.min(100, Math.ceil((Math.max(...values) + 6) / 10) * 10);
	return high - low < 20 ? [Math.max(0, high - 20), Math.max(20, high)] : [low, high];
}

export function trajectory(points: YearPoint[]): Trajectory {
	const [low, high] = domain(points.flatMap((point) => [point.average, point.expected]));
	const first = points[0]?.year ?? 1;
	const last = points[points.length - 1]?.year ?? first;
	const start = PLOT.left + PLOT.inset;
	const across = PLOT.width - PLOT.right - PLOT.inset - start;
	const floor = PLOT.height - PLOT.bottom;
	const x = (year: number) => start + (last === first ? across / 2 : ((year - first) / (last - first)) * across);
	const y = (value: number) => PLOT.top + (1 - (value - low) / (high - low)) * (floor - PLOT.top);
	const path = (values: number[]) =>
		values.map((value, index) => `${index ? "L" : "M"}${x(points[index].year).toFixed(1)} ${y(value).toFixed(1)}`).join("");
	const grid = [];
	for (let value = low; value <= high; value += 10) grid.push({ value, y: y(value) });
	const actual = path(points.map((point) => point.average));
	return {
		grid,
		actual,
		area: points.length ? `${actual}L${x(last).toFixed(1)} ${floor}L${x(first).toFixed(1)} ${floor}Z` : "",
		expected: path(points.map((point) => point.expected)),
		years: points.map((point) => ({
			year: point.year,
			x: x(point.year),
			actual: y(point.average),
			expected: y(point.expected),
			ahead: point.average >= point.expected,
		})),
	};
}

export type Arc<K extends string = string> = { key: K; length: number; start: number };

export function arcs<K extends string>(parts: Array<{ key: K; value: number }>, circumference: number, gap = 0): Arc<K>[] {
	const total = parts.reduce((sum, part) => sum + part.value, 0);
	const shown = parts.filter((part) => part.value > 0);
	const room = circumference - gap * shown.length;
	let start = 0;
	return shown.map((part) => {
		const length = total === 0 ? 0 : (part.value / total) * room;
		const arc = { key: part.key, length, start };
		start += length + gap;
		return arc;
	});
}
