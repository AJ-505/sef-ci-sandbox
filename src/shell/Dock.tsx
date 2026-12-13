import { DotsNine } from "@phosphor-icons/react";
import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { cx } from "@/design-system/ui";
import { api } from "@/lib/queries";
import { useStaffQueryWhen } from "@/lib/session";
import { MORE, MORE_SLOT, type Page, pageOf, slotOf, TABS } from "@/shell/nav";
import { dockMode, moreOpen, predictedTab, useStore } from "@/shell/store";

export function usePathname() {
	return useRouterState({ select: (state) => state.location.pathname });
}

export type DockCounts = Partial<Record<NonNullable<Page["count"]>, number>>;

export function Dock() {
	const desk = useStaffQueryWhen(api.issues.onMyDeskCount, {}, true).data;
	const unread = useStaffQueryWhen(api.inbox.unreadCount, {}, true).data;
	return <DockTabs counts={{ desk, unread }} />;
}

export function DockTabs({ counts }: { counts: DockCounts }) {
	const mode = useStore(dockMode);
	const predicted = useStore(predictedTab);
	const more = useStore(moreOpen);
	const pathname = usePathname();
	const router = useRouter();
	const slot = slotOf(pathname);
	const morePage = slot === MORE_SLOT ? pageOf(pathname) : undefined;

	useEffect(() => router.subscribe("onResolved", () => moreOpen.set(false)), [router]);

	return (
		<nav
			aria-label="Main"
			className="dock"
			data-mode={mode}
			onFocus={() => {
				if (dockMode.get() === "hidden") dockMode.set("peek");
			}}
		>
			<div className="dock-tabs" data-dock-tabs>
				{TABS.map((tab, index) => (
					<Tab
						key={tab.to}
						page={tab}
						number={index + 1}
						active={slot === index}
						predicted={predicted === index}
						count={tab.count ? counts[tab.count] : undefined}
					/>
				))}
				<button
					type="button"
					className="tab"
					data-active={slot === MORE_SLOT || undefined}
					data-predicted={predicted === MORE_SLOT || undefined}
					aria-expanded={more}
					aria-haspopup="menu"
					onClick={() => moreOpen.set(!moreOpen.get())}
				>
					<span className="tab-number">9</span>
					{morePage ? (
						<morePage.icon size={15} weight="duotone" />
					) : (
						<DotsNine size={15} weight="bold" />
					)}
					<span className="tab-label">{morePage?.label ?? "More"}</span>
				</button>
			</div>
			{more ? <MoreMenu /> : null}
		</nav>
	);
}

function Tab({
	page,
	number,
	active,
	predicted,
	count,
}: {
	page: Page;
	number: number;
	active: boolean;
	predicted: boolean;
	count: number | undefined;
}) {
	const Icon = page.icon;
	return (
		<Link
			to={page.to}
			className="tab"
			data-active={active || undefined}
			data-predicted={predicted || undefined}
			aria-current={active ? "page" : undefined}
			title={page.hint}
		>
			<span className="tab-number">{number}</span>
			<Icon size={15} weight={active ? "fill" : "duotone"} />
			<span className="tab-label">{page.label}</span>
			{count ? <span className="tab-count numeric">{count}</span> : null}
		</Link>
	);
}

function MoreMenu() {
	const menu = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const close = (event: PointerEvent) => {
			const target = event.target as Node;
			if (menu.current?.contains(target)) return;
			if ((target as HTMLElement).closest?.("[aria-haspopup=menu]")) return;
			moreOpen.set(false);
		};
		const onEscape = (event: KeyboardEvent) => {
			if (event.key === "Escape") moreOpen.set(false);
		};
		document.addEventListener("pointerdown", close);
		document.addEventListener("keydown", onEscape);
		menu.current?.querySelector("a")?.focus();
		return () => {
			document.removeEventListener("pointerdown", close);
			document.removeEventListener("keydown", onEscape);
		};
	}, []);

	return (
		<div ref={menu} role="menu" aria-label="More pages" className="more-menu">
			{MORE.map((page) => {
				const Icon = page.icon;
				return (
					<Link
						key={page.to}
						to={page.to}
						role="menuitem"
						className={cx(
							"group flex items-start gap-3 rounded-xl p-2.5 transition-colors hover:bg-accent-soft focus-visible:bg-accent-soft",
						)}
					>
						<span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent transition-transform duration-300 ease-spring group-hover:scale-110">
							<Icon size={18} weight="duotone" />
						</span>
						<span className="min-w-0">
							<span className="block text-[13px] font-medium text-ink">
								{page.label}
							</span>
							<span className="block truncate text-[11.5px] text-muted">
								{page.hint}
							</span>
						</span>
					</Link>
				);
			})}
		</div>
	);
}
