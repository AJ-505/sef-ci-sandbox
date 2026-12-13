import {
	ArrowsLeftRight,
	CaretLeft,
	CaretRight,
	MagnifyingGlass,
	Moon,
	Sun,
} from "@phosphor-icons/react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Avatar, cx, Skeleton } from "@/design-system/ui";
import { useActor } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import { Dock, usePathname } from "@/shell/Dock";
import { isTyping } from "@/shell/keys";
import { MORE_SLOT, slotOf, TABS } from "@/shell/nav";
import { Palette } from "@/shell/Palette";
import { follow, type Motion, nearestCenter, read } from "@/shell/pointer";
import { SceneRail, stepScene } from "@/shell/scenes";
import {
	dockMode,
	edgeNear,
	moreOpen,
	paletteOpen,
	predictedTab,
	useStore,
} from "@/shell/store";

export function Deck({ children }: { children: React.ReactNode }) {
	return (
		<DeckFrame profile={<Profile />} dock={<Dock />} palette={<Palette />}>
			{children}
		</DeckFrame>
	);
}

export function DeckFrame({
	profile,
	dock,
	palette,
	children,
}: {
	profile: React.ReactNode;
	dock: React.ReactNode;
	palette: React.ReactNode;
	children: React.ReactNode;
}) {
	useEffect(() => {
		document.documentElement.dataset.ready = "true";
	}, []);
	useDeckKeys();
	useBoardPointer();

	return (
		<div className="deck">
			<TopBar profile={profile} />
			<div id="board-frame" className="board-frame">
				<main id="board" data-scroll-restoration-id="board" className="board scroll-thin">
					{children}
				</main>
				<div className="board-fade" aria-hidden />
				<SceneRail />
				<EdgePeeks />
				{dock}
			</div>
			{palette}
		</div>
	);
}

function TopBar({ profile }: { profile: React.ReactNode }) {
	return (
		<header className="topbar">
			<Link to="/" className="flex min-w-0 items-center gap-2.5" aria-label="Pulse, the home board">
				<img src="/pau-logo.png" alt="" className="h-7 w-auto shrink-0" />
				<span className="display hidden truncate text-[21px] text-ink sm:inline">
					Student Experience
				</span>
			</Link>
			<SearchTrigger />
			<div className="flex shrink-0 items-center gap-2">
				<ThemeSwitch />
				{profile}
			</div>
		</header>
	);
}

function SearchTrigger() {
	return (
		<button
			type="button"
			onClick={() => paletteOpen.set(true)}
			className="search-trigger group"
			aria-label="Search everything"
			aria-keyshortcuts="Control+K"
		>
			<MagnifyingGlass size={15} weight="bold" className="text-accent" />
			<span className="hidden truncate md:inline">
				Search students, touchpoints, details
			</span>
			<span className="ml-auto hidden items-center gap-1 md:flex">
				<span className="kbd">Ctrl</span>
				<span className="kbd">K</span>
			</span>
		</button>
	);
}

function ThemeSwitch() {
	const { theme, toggle } = useTheme();
	return (
		<button
			type="button"
			role="switch"
			aria-checked={theme === "dark"}
			aria-label="Dark mode"
			onClick={(event) => {
				const box = event.currentTarget.getBoundingClientRect();
				toggle({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
			}}
			className="theme-switch"
		>
			<span className="theme-knob">
				<Sun size={13} weight="fill" className="theme-sun" />
				<Moon size={13} weight="fill" className="theme-moon" />
			</span>
		</button>
	);
}

function Profile() {
	const { actor, signOut } = useActor();
	const [open, setOpen] = useState(false);
	const box = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!open) return;
		const close = (event: PointerEvent) => {
			if (!box.current?.contains(event.target as Node)) setOpen(false);
		};
		const escape = (event: KeyboardEvent) => {
			if (event.key === "Escape") setOpen(false);
		};
		document.addEventListener("pointerdown", close);
		document.addEventListener("keydown", escape);
		return () => {
			document.removeEventListener("pointerdown", close);
			document.removeEventListener("keydown", escape);
		};
	}, [open]);

	return (
		<div ref={box} className="relative">
			<button
				type="button"
				onClick={() => setOpen(!open)}
				aria-expanded={open}
				aria-label={`${actor.fullName}, profile menu`}
				className="flex items-center gap-2 rounded-full border border-transparent py-0.5 pr-2.5 pl-0.5 transition-colors hover:border-border hover:bg-panel"
			>
				<Avatar name={actor.fullName} size={30} />
				<span className="hidden flex-col items-start leading-tight lg:flex">
					<span className="max-w-40 truncate text-[12.5px] font-medium text-ink">
						{actor.fullName}
					</span>
					<span className="max-w-40 truncate text-[10.5px] text-muted">
						{actor.title}
					</span>
				</span>
			</button>
			{open ? (
				<div className="popover absolute top-full right-0 z-50 mt-2 w-64 p-1.5">
					<div className="flex items-center gap-2.5 px-2.5 py-2">
						<Avatar name={actor.fullName} size={36} />
						<div className="min-w-0">
							<p className="truncate text-[13px] font-medium text-ink">{actor.fullName}</p>
							<p className="truncate text-[11px] text-muted">{actor.title}</p>
						</div>
					</div>
					<button
						type="button"
						onClick={() => void signOut()}
						className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-ink-soft transition-colors hover:bg-accent-soft hover:text-ink"
					>
						<ArrowsLeftRight size={15} />
						Switch profile
					</button>
				</div>
			) : null}
		</div>
	);
}

function EdgePeeks() {
	const edge = useStore(edgeNear);
	const pathname = usePathname();
	const slot = slotOf(pathname);
	const previous = slot > 0 ? TABS[Math.min(slot, TABS.length) - 1] : undefined;
	const next = slot >= 0 && slot < TABS.length - 1 ? TABS[slot + 1] : undefined;

	return (
		<>
			{previous ? (
				<Link
					to={previous.to}
					className="edge-peek edge-left"
					data-on={edge === "left" || undefined}
					tabIndex={-1}
					aria-hidden
				>
					<CaretLeft size={14} weight="bold" />
					<span className="tab-number">{TABS.indexOf(previous) + 1}</span>
					<span className="edge-label">{previous.label}</span>
				</Link>
			) : null}
			{next ? (
				<Link
					to={next.to}
					className="edge-peek edge-right"
					data-on={edge === "right" || undefined}
					tabIndex={-1}
					aria-hidden
				>
					<span className="edge-label">{next.label}</span>
					<span className="tab-number">{TABS.indexOf(next) + 1}</span>
					<CaretRight size={14} weight="bold" />
				</Link>
			) : null}
		</>
	);
}

function flashDock() {
	if (dockMode.get() !== "hidden") return;
	dockMode.set("peek");
	window.setTimeout(() => {
		if (dockMode.get() === "peek") dockMode.set("hidden");
	}, 1600);
}

function useDeckKeys() {
	const navigate = useNavigate();

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.defaultPrevented || event.isComposing) return;
			const command = event.ctrlKey || event.metaKey;
			if (command && event.key.toLowerCase() === "k") {
				event.preventDefault();
				flushSync(() => paletteOpen.set(!paletteOpen.get()));
				return;
			}
			if (paletteOpen.get() || command || event.altKey) return;
			if (isTyping(event.target)) return;

			if (/^[1-9]$/.test(event.key)) {
				event.preventDefault();
				const slot = Number(event.key) - 1;
				flashDock();
				if (slot === MORE_SLOT) moreOpen.set(!moreOpen.get());
				else if (TABS[slot]) void navigate({ to: TABS[slot].to });
				return;
			}
			if (event.key === "ArrowDown" || event.key === "ArrowUp") {
				if (moreOpen.get()) return;
				if (stepScene(event.key === "ArrowDown" ? 1 : -1)) event.preventDefault();
				return;
			}
			if (event.key === "/") {
				event.preventDefault();
				flushSync(() => paletteOpen.set(true));
				return;
			}
			if (event.key.length === 1 && /\S/.test(event.key)) {
				flushSync(() => paletteOpen.set(true));
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [navigate]);
}

function useBoardPointer() {
	const router = useRouter();

	useEffect(() => {
		const frame = document.getElementById("board-frame");
		const board = document.getElementById("board");
		if (!frame || !board) return;
		let rect = frame.getBoundingClientRect();
		let centers: number[] = [];
		let motion: Motion | null = null;
		let pending: PointerEvent | null = null;
		let raf = 0;
		let leaveTimer = 0;
		const preloaded = new Set<string>();

		const measure = () => {
			rect = frame.getBoundingClientRect();
			const tabs = frame.querySelectorAll<HTMLElement>("[data-dock-tabs] > .tab");
			centers = [...tabs].map((tab) => {
				const box = tab.getBoundingClientRect();
				return box.left + box.width / 2;
			});
		};
		const resize = new ResizeObserver(measure);
		resize.observe(frame);
		measure();

		const settle = () => {
			raf = 0;
			const event = pending;
			if (!event) return;
			motion = follow(motion, event.clientX, event.clientY, event.timeStamp);
			const reading = read(motion, rect);
			const mode = dockMode.get();

			if (reading.nearBottom) {
				window.clearTimeout(leaveTimer);
				leaveTimer = 0;
				if (mode === "hidden") dockMode.set("peek");
				const index = nearestCenter(centers, reading.aimX);
				predictedTab.set(index);
				const page = TABS[index];
				if (page && !preloaded.has(page.to)) {
					preloaded.add(page.to);
					void router.preloadRoute({ to: page.to }).catch(() => {});
				}
			} else {
				predictedTab.set(-1);
				if (mode === "peek" && reading.farFromBottom && !leaveTimer) {
					leaveTimer = window.setTimeout(() => {
						leaveTimer = 0;
						if (dockMode.get() === "peek" && !moreOpen.get()) dockMode.set("hidden");
					}, 420);
				}
			}
			const overRail = (event.target as Element | null)?.closest?.(".scene-rail, .scene-next");
			edgeNear.set(overRail ? null : reading.edge);
		};

		const onMove = (event: PointerEvent) => {
			if (event.pointerType !== "mouse") return;
			pending = event;
			if (!raf) raf = requestAnimationFrame(settle);
		};
		const onLeave = () => {
			edgeNear.set(null);
			predictedTab.set(-1);
		};
		const onBoardDown = (event: PointerEvent) => {
			if (event.pointerType !== "mouse") return;
			if (dockMode.get() !== "hidden") dockMode.set("hidden");
			moreOpen.set(false);
		};

		window.addEventListener("pointermove", onMove, { passive: true });
		document.documentElement.addEventListener("pointerleave", onLeave);
		board.addEventListener("pointerdown", onBoardDown);
		return () => {
			cancelAnimationFrame(raf);
			window.clearTimeout(leaveTimer);
			resize.disconnect();
			window.removeEventListener("pointermove", onMove);
			document.documentElement.removeEventListener("pointerleave", onLeave);
			board.removeEventListener("pointerdown", onBoardDown);
		};
	}, [router]);
}

export function BoardPending() {
	return (
		<div className="px-5 pt-7 pb-8 md:px-8" aria-busy="true" aria-label="Loading">
			<Skeleton className="h-3 w-24" />
			<Skeleton className="mt-3 h-10 w-80 max-w-full" />
			<Skeleton className="mt-3 h-3 w-[28rem] max-w-full" />
			<div className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-4">
				{[0, 1, 2, 3].map((key) => (
					<Skeleton key={key} className="h-28 rounded-panel" />
				))}
			</div>
			<div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
				<Skeleton className="h-80 rounded-panel xl:col-span-2" />
				<Skeleton className={cx("h-80 rounded-panel")} />
			</div>
		</div>
	);
}
