import { useEffect, useRef } from "react";

const STALL_MS = 45;

export function ControlJankScene() {
	const boxRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		let running = true;
		let frame = 0;

		const tick = () => {
			if (!running) return;
			const stallUntil = performance.now() + STALL_MS;
			while (performance.now() < stallUntil) {}
			const element = boxRef.current;
			if (element) {
				const offset = 160 + 120 * Math.sin(performance.now() / 400);
				element.style.transform = `translate3d(${offset}px, 0, 0)`;
			}
			frame = requestAnimationFrame(tick);
		};

		frame = requestAnimationFrame(tick);
		return () => {
			running = false;
			cancelAnimationFrame(frame);
		};
	}, []);

	return (
		<div
			data-jank-scene
			className="flex h-full w-full items-center justify-center overflow-hidden bg-surface"
		>
			<div className="w-[520px]">
				<div
					ref={boxRef}
					data-jank-box
					className="size-24 rounded-2xl"
					style={{ background: "var(--risk-high)", willChange: "transform" }}
				/>
			</div>
		</div>
	);
}
