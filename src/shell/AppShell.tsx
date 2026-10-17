import {
	Buildings,
	ChartLineUp,
	ClipboardText,
	FileText,
	HandHeart,
	Handshake,
	House,
	List,
	Megaphone,
	Moon,
	PlugsConnected,
	SquaresFour,
	Sun,
	Tray,
	Users,
	Waves,
	X,
} from "@phosphor-icons/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button, cx, Select } from "@/design-system/ui";
import { api, convexQuery } from "@/lib/queries";
import { useTheme } from "@/lib/theme";
import { useViewer } from "@/lib/viewer";

const MAIN_NAV = [
	{ to: "/", label: "Home", icon: SquaresFour },
	{ to: "/issues", label: "Issues", icon: Tray },
	{ to: "/assignment", label: "Assign work", icon: ClipboardText },
	{ to: "/reports", label: "Reports", icon: FileText },
	{ to: "/sources", label: "Forms and sources", icon: PlugsConnected },
] as const;

const MORE_NAV = [
	{ to: "/students", label: "Students", icon: Users },
	{ to: "/mentorship", label: "Mentorship", icon: Handshake },
	{ to: "/residence", label: "Residence life", icon: House },
	{ to: "/student-life", label: "Student life", icon: Megaphone },
	{ to: "/schools", label: "Schools", icon: Buildings },
	{ to: "/analytics", label: "Trends", icon: ChartLineUp },
	{ to: "/touchpoints", label: "Where records come from", icon: Waves },
	{ to: "/support", label: "Support given", icon: HandHeart },
] as const;

function usePathname() {
	return useRouterState({ select: (state) => state.location.pathname });
}

function useIsActive() {
	const pathname = usePathname();
	return (to: string) =>
		to === "/" ? pathname === "/" : pathname.startsWith(to);
}

export function AppShell({ children }: { children: React.ReactNode }) {
	const { theme, toggle } = useTheme();
	const isActive = useIsActive();
	const [menuOpen, setMenuOpen] = useState(false);

	useEffect(() => {
		document.documentElement.dataset.ready = "true";
	}, []);

	useEffect(() => {
		if (!menuOpen) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape") setMenuOpen(false);
		};
		document.addEventListener("keydown", onKey);
		document.body.style.overflow = "hidden";
		return () => {
			document.removeEventListener("keydown", onKey);
			document.body.style.overflow = "";
		};
	}, [menuOpen]);

	return (
		<div className="min-h-[100dvh] bg-surface">
			<div className="mx-auto flex min-h-[100dvh] w-full max-w-[1600px]">
				<aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 flex-col border-r border-border bg-panel lg:flex">
					<Brand />
					<SidebarNav isActive={isActive} />
					<SidebarFooter />
				</aside>

				<div className="flex min-w-0 flex-1 flex-col">
					<header className="sticky top-0 z-20 border-b border-border bg-panel/85 backdrop-blur-md lg:hidden">
						<div className="flex items-center justify-between gap-2 px-3 py-2.5">
							<div className="flex items-center gap-1.5">
								<Button
									variant="ghost"
									onClick={() => setMenuOpen(true)}
									aria-label="Open navigation"
									className="size-9 p-0"
								>
									<List size={20} />
								</Button>
								<Brand compact />
							</div>
							<ThemeToggle theme={theme} toggle={toggle} iconOnly />
						</div>
					</header>
					<main className="min-w-0 flex-1">{children}</main>
				</div>
			</div>

			<div
				className={cx(
					"fixed inset-0 z-40 lg:hidden",
					menuOpen ? "" : "pointer-events-none",
				)}
				aria-hidden={!menuOpen}
				inert={!menuOpen}
			>
				<button
					type="button"
					aria-label="Close navigation"
					onClick={() => setMenuOpen(false)}
					className={cx(
						"absolute inset-0 cursor-default bg-black/45 transition-opacity duration-200",
						menuOpen ? "opacity-100" : "opacity-0",
					)}
				/>
				<aside
					className={cx(
						"absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-border bg-panel shadow-raised transition-transform duration-200 ease-out",
						menuOpen ? "translate-x-0" : "-translate-x-full",
					)}
				>
					<div className="flex items-center justify-between pr-2">
						<Brand />
						<Button
							variant="ghost"
							onClick={() => setMenuOpen(false)}
							aria-label="Close navigation"
							className="size-9 p-0"
						>
							<X size={18} />
						</Button>
					</div>
					<SidebarNav
						isActive={isActive}
						onNavigate={() => setMenuOpen(false)}
					/>
					<SidebarFooter />
				</aside>
			</div>
		</div>
	);
}

function SidebarNav({
	isActive,
	onNavigate,
}: {
	isActive: (to: string) => boolean;
	onNavigate?: () => void;
}) {
	const { viewer } = useViewer();
	const { data: open } = useSuspenseQuery(convexQuery(api.issues.open, {}));
	const mine = open.filter((issue) =>
		viewer.layer === "officer"
			? issue.staffId === viewer._id
			: issue.layer === viewer.layer,
	).length;

	return (
		<nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-3">
			{MAIN_NAV.map((item) => (
				<NavLink
					key={item.to}
					{...item}
					active={isActive(item.to)}
					onClick={onNavigate}
					count={item.to === "/issues" ? mine : undefined}
				/>
			))}
			<p className="px-2.5 pt-5 pb-1.5 text-[10px] font-medium tracking-wide text-faint uppercase">
				Look closer
			</p>
			{MORE_NAV.map((item) => (
				<NavLink
					key={item.to}
					{...item}
					active={isActive(item.to)}
					onClick={onNavigate}
				/>
			))}
		</nav>
	);
}

function SidebarFooter() {
	return (
		<div className="border-t border-border px-3 py-3">
			<FooterContent />
		</div>
	);
}

function FooterContent() {
	const { theme, toggle } = useTheme();
	return (
		<>
			<ViewerPicker />
			<ThemeToggle theme={theme} toggle={toggle} />
			<p className="px-2 pt-3 text-[10px] font-medium uppercase tracking-wide text-faint">
				Pan-Atlantic University
			</p>
		</>
	);
}

function Brand({ compact = false }: { compact?: boolean }) {
	return (
		<div
			className={cx(
				"flex items-center gap-2.5",
				compact ? "" : "border-b border-border px-4 py-4",
			)}
		>
			<img
				src="/pau-logo.png"
				alt="Pan-Atlantic University"
				className="h-9 w-auto shrink-0"
			/>
			<span className="flex flex-col leading-tight">
				<span className="text-[13px] font-semibold tracking-tight text-ink">
					Student Experience
				</span>
				<span className="text-[11px] text-muted">Framework</span>
			</span>
		</div>
	);
}

function ViewerPicker() {
	const { viewer, staff, setViewer } = useViewer();
	return (
		<div className="mb-2 flex flex-col gap-1 px-2">
			<span className="text-[10px] font-medium tracking-wide text-faint uppercase">
				You are
			</span>
			<Select
				value={viewer._id}
				onChange={setViewer}
				ariaLabel="Who are you"
				className="w-full"
				options={staff.map((member) => ({
					value: member._id,
					label: `${member.fullName}, ${member.title}`,
				}))}
			/>
		</div>
	);
}

function NavLink({
	to,
	label,
	icon: Icon,
	active,
	onClick,
	count,
}: {
	to: string;
	label: string;
	count?: number;
	icon: React.ComponentType<{
		size?: number;
		weight?: "regular" | "fill" | "duotone";
	}>;
	active: boolean;
	onClick?: () => void;
}) {
	return (
		<Link
			to={to}
			onClick={onClick}
			className={cx(
				"inline-flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors duration-150",
				active
					? "bg-accent-soft text-accent"
					: "text-ink-soft hover:bg-panel-muted hover:text-ink",
			)}
		>
			<Icon size={17} weight={active ? "fill" : "regular"} />
			{label}
			{count ? (
				<span className="numeric ml-auto rounded bg-accent px-1.5 text-[11px] leading-5 text-accent-ink">
					{count}
				</span>
			) : null}
		</Link>
	);
}

function ThemeToggle({
	theme,
	toggle,
	iconOnly = false,
}: {
	theme: string;
	toggle: () => void;
	iconOnly?: boolean;
}) {
	const isDark = theme === "dark";
	if (iconOnly) {
		return (
			<Button
				variant="ghost"
				onClick={toggle}
				aria-label="Toggle colour theme"
				className="size-8 p-0"
			>
				{isDark ? <Sun size={16} /> : <Moon size={16} />}
			</Button>
		);
	}
	return (
		<Button
			variant="ghost"
			onClick={toggle}
			className="w-full justify-start"
			aria-label="Toggle colour theme"
		>
			{isDark ? <Sun size={16} /> : <Moon size={16} />}
			{isDark ? "Light mode" : "Dark mode"}
		</Button>
	);
}

export function PageHeader({
	title,
	description,
	actions,
}: {
	title: string;
	description?: string;
	actions?: React.ReactNode;
}) {
	return (
		<div className="flex flex-wrap items-end justify-between gap-3 border-b border-border px-5 py-5 md:px-8">
			<div>
				<h1 className="text-xl font-semibold tracking-tight text-ink md:text-2xl">
					{title}
				</h1>
				{description ? (
					<p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>
				) : null}
			</div>
			{actions ? (
				<div className="flex items-center gap-2">{actions}</div>
			) : null}
		</div>
	);
}

export function PageBody({
	children,
	className,
}: {
	children: React.ReactNode;
	className?: string;
}) {
	return <div className={cx("px-5 py-6 md:px-8", className)}>{children}</div>;
}
