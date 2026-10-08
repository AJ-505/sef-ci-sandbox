import {
	BellRinging,
	Buildings,
	ChartLineUp,
	HandHeart,
	Handshake,
	House,
	Megaphone,
	Moon,
	SquaresFour,
	Sun,
	Users,
	Waves,
} from "@phosphor-icons/react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Button, cx } from "@/design-system/ui";
import { useTheme } from "@/lib/theme";

const NAV = [
	{ to: "/", label: "Executive overview", icon: SquaresFour },
	{ to: "/students", label: "Students", icon: Users },
	{ to: "/alerts", label: "Early alerts", icon: BellRinging },
	{ to: "/support", label: "Support actions", icon: HandHeart },
	{ to: "/touchpoints", label: "Touchpoints", icon: Waves },
	{ to: "/mentorship", label: "Mentorship", icon: Handshake },
	{ to: "/residence", label: "Residence life", icon: House },
	{ to: "/student-life", label: "Student life", icon: Megaphone },
	{ to: "/schools", label: "Schools", icon: Buildings },
	{ to: "/analytics", label: "Analytics", icon: ChartLineUp },
] as const;

function useIsActive() {
	const pathname = useRouterState({
		select: (state) => state.location.pathname,
	});
	return (to: string) =>
		to === "/" ? pathname === "/" : pathname.startsWith(to);
}

export function AppShell({ children }: { children: React.ReactNode }) {
	const { theme, toggle } = useTheme();
	const isActive = useIsActive();

	return (
		<div className="min-h-[100dvh] bg-surface">
			<div className="mx-auto flex min-h-[100dvh] w-full max-w-[1600px]">
				<aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 flex-col border-r border-border bg-panel lg:flex">
					<Brand />
					<nav className="flex flex-1 flex-col gap-0.5 px-3 py-3">
						{NAV.map((item) => (
							<NavLink key={item.to} {...item} active={isActive(item.to)} />
						))}
					</nav>
					<div className="border-t border-border px-3 py-3">
						<ThemeToggle theme={theme} toggle={toggle} />
						<p className="px-2 pt-3 text-[10px] font-medium uppercase tracking-wide text-faint">
							Pan-Atlantic University
						</p>
					</div>
				</aside>

				<div className="flex min-w-0 flex-1 flex-col">
					<header className="sticky top-0 z-20 border-b border-border bg-panel/85 backdrop-blur-md lg:hidden">
						<div className="flex items-center justify-between px-4 py-3">
							<Brand compact />
							<ThemeToggle theme={theme} toggle={toggle} iconOnly />
						</div>
						<nav className="flex gap-1 overflow-x-auto px-3 pb-2">
							{NAV.map((item) => (
								<NavLink
									key={item.to}
									{...item}
									active={isActive(item.to)}
									compact
								/>
							))}
						</nav>
					</header>
					<main className="min-w-0 flex-1">{children}</main>
				</div>
			</div>
		</div>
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

function NavLink({
	to,
	label,
	icon: Icon,
	active,
	compact = false,
}: {
	to: string;
	label: string;
	icon: React.ComponentType<{
		size?: number;
		weight?: "regular" | "fill" | "duotone";
	}>;
	active: boolean;
	compact?: boolean;
}) {
	return (
		<Link
			to={to}
			className={cx(
				"inline-flex items-center gap-2.5 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors duration-150",
				compact ? "px-2.5 py-1.5" : "px-2.5 py-2",
				active
					? "bg-accent-soft text-accent"
					: "text-ink-soft hover:bg-panel-muted hover:text-ink",
			)}
		>
			<Icon size={17} weight={active ? "fill" : "regular"} />
			{label}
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
