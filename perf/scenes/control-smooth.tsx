const BOX_COUNT = 40;

const KEYFRAMES = `
@keyframes perf-drift {
	0% { transform: translate3d(0, 0, 0) rotate(0deg); }
	25% { transform: translate3d(8px, -6px, 0) rotate(3deg); }
	50% { transform: translate3d(0, -10px, 0) rotate(0deg); }
	75% { transform: translate3d(-8px, -6px, 0) rotate(-3deg); }
	100% { transform: translate3d(0, 0, 0) rotate(0deg); }
}
.perf-drift {
	animation-name: perf-drift;
	animation-timing-function: ease-in-out;
	animation-iteration-count: infinite;
	animation-direction: alternate;
	will-change: transform;
}
`;

const COLORS = [
	"var(--accent)",
	"var(--risk-low)",
	"var(--risk-medium)",
	"var(--risk-high)",
	"#6366f1",
	"#0ea5e9",
	"#a855f7",
];

export function ControlSmoothScene() {
	return (
		<div
			data-smooth-scene
			className="flex h-full w-full items-center justify-center bg-surface p-6"
		>
			<div className="rounded-panel border border-border bg-panel p-4 shadow-raised">
				<div className="grid h-[420px] w-[620px] grid-cols-8 grid-rows-5 gap-1.5">
					{Array.from({ length: BOX_COUNT }, (_, index) => (
						<div
							key={index}
							data-smooth-box
							className="perf-drift h-full w-full rounded-md"
							style={{
								animationDuration: `${1.6 + (index % 7) * 0.24}s`,
								animationDelay: `${(index % 11) * 0.07}s`,
								background: COLORS[index % COLORS.length],
							}}
						/>
					))}
				</div>
			</div>
			<style>{KEYFRAMES}</style>
		</div>
	);
}
