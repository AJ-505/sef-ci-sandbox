import { ArrowDown } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cx } from "@/design-system/ui";
import { createStore, useStore } from "@/shell/store";

type SceneInfo = { id: string; title: string; element: HTMLElement };

const scenes = createStore<SceneInfo[]>([]);
const activeScene = createStore(0);

function inDocumentOrder(list: SceneInfo[]): SceneInfo[] {
	return [...list].sort((a, b) =>
		a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING
			? -1
			: 1,
	);
}

export function Scene({
	id,
	title,
	children,
	className,
}: {
	id: string;
	title: string;
	children: React.ReactNode;
	className?: string;
}) {
	const ref = useRef<HTMLElement>(null);

	useLayoutEffect(() => {
		const element = ref.current;
		if (!element) return;
		const info = { id, title, element };
		scenes.set(inDocumentOrder([...scenes.get(), info]));
		return () => scenes.set(scenes.get().filter((scene) => scene !== info));
	}, [id, title]);

	return (
		<section
			ref={ref}
			id={`scene-${id}`}
			data-scene={id}
			aria-label={title}
			className={cx("scene", className)}
		>
			{children}
		</section>
	);
}

function board(): HTMLElement | null {
	return document.getElementById("board");
}

export function goToScene(index: number) {
	const list = scenes.get();
	const scene = list[Math.max(0, Math.min(list.length - 1, index))];
	const root = board();
	if (!scene || !root) return;
	const offset =
		scene.element.getBoundingClientRect().top - root.getBoundingClientRect().top;
	const top = index === 0 ? 0 : root.scrollTop + offset - 12;
	root.scrollTo({ top, behavior: "smooth" });
}

export function stepScene(direction: 1 | -1): boolean {
	const list = scenes.get();
	if (list.length < 2) return false;
	const next = activeScene.get() + direction;
	if (next < 0 || next >= list.length) return false;
	goToScene(next);
	return true;
}

export function SceneRail() {
	const list = useStore(scenes);
	const active = useStore(activeScene);
	const [open, setOpen] = useState(false);

	useEffect(() => {
		const root = board();
		if (!root || list.length < 2) return;
		const visible = new Map<Element, boolean>();
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) visible.set(entry.target, entry.isIntersecting);
				const atEnd = root.scrollTop + root.clientHeight >= root.scrollHeight - 4;
				const index = atEnd
					? list.length - 1
					: list.findIndex((scene) => visible.get(scene.element));
				if (index >= 0) activeScene.set(index);
			},
			{ root, rootMargin: "-30% 0px -62% 0px" },
		);
		for (const scene of list) observer.observe(scene.element);
		const onScroll = () => {
			if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) {
				activeScene.set(list.length - 1);
			} else if (root.scrollTop < 8) {
				activeScene.set(0);
			}
		};
		root.addEventListener("scroll", onScroll, { passive: true });
		return () => {
			observer.disconnect();
			root.removeEventListener("scroll", onScroll);
			activeScene.set(0);
		};
	}, [list]);

	if (list.length < 2) return null;
	const next = list[active + 1];

	return (
		<>
			<nav
				aria-label="Sections on this page"
				className="scene-rail"
				data-open={open || undefined}
				onPointerEnter={() => setOpen(true)}
				onPointerLeave={() => setOpen(false)}
				onFocus={() => setOpen(true)}
				onBlur={() => setOpen(false)}
			>
				{list.map((scene, index) => (
					<button
						type="button"
						key={scene.id}
						className="scene-dot"
						data-active={index === active || undefined}
						aria-current={index === active ? "true" : undefined}
						onClick={() => goToScene(index)}
					>
						<span className="scene-label">{scene.title}</span>
						<span className="scene-pip" />
					</button>
				))}
			</nav>
			<button
				type="button"
				className="scene-next"
				data-hidden={!next || undefined}
				tabIndex={next ? 0 : -1}
				onClick={() => goToScene(active + 1)}
			>
				<ArrowDown size={13} weight="bold" className="scene-next-arrow" />
				<span className="truncate">{next?.title ?? ""}</span>
				<span className="kbd">↓</span>
			</button>
		</>
	);
}
