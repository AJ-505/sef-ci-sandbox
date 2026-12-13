import type { Severity } from "@convex/constants";
import { initials } from "@/lib/format";
import { RISK_CHIP, RISK_TEXT } from "@/lib/risk";

const AVATAR_HUES = [214, 224, 200, 232, 244, 190, 258, 206, 170, 330];

export function cx(
	...values: Array<string | false | null | undefined>
): string {
	return values.filter(Boolean).join(" ");
}

export function Panel({
	children,
	className,
	as: Tag = "section",
}: {
	children: React.ReactNode;
	className?: string;
	as?: "section" | "div" | "article" | "aside";
}) {
	return (
		<Tag
			className={cx(
				"sheet",
				className,
			)}
		>
			{children}
		</Tag>
	);
}

export function PanelHeader({
	title,
	description,
	action,
	className,
}: {
	title: string;
	description?: string;
	action?: React.ReactNode;
	className?: string;
}) {
	return (
		<div
			className={cx(
				"flex items-start justify-between gap-4 px-5 pt-4 pb-3",
				className,
			)}
		>
			<div className="min-w-0">
				<h2 className="text-[13.5px] font-semibold tracking-[-0.01em] text-ink">
					{title}
				</h2>
				{description ? (
					<p className="mt-0.5 text-xs text-muted">{description}</p>
				) : null}
			</div>
			{action ? <div className="shrink-0">{action}</div> : null}
		</div>
	);
}

export function PanelBody({
	children,
	className,
}: {
	children: React.ReactNode;
	className?: string;
}) {
	return <div className={cx("px-5 pb-5", className)}>{children}</div>;
}

export function Badge({
	children,
	className,
	tone = "neutral",
}: {
	children: React.ReactNode;
	className?: string;
	tone?: "neutral" | "accent" | "outline";
}) {
	const tones = {
		neutral: "bg-panel-muted text-muted border-border",
		accent:
			"bg-accent-soft text-accent border-[color-mix(in_srgb,var(--accent)_22%,transparent)]",
		outline: "bg-transparent text-ink-soft border-border-strong",
	};
	return (
		<span
			className={cx(
				"inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap",
				tones[tone],
				className,
			)}
		>
			{children}
		</span>
	);
}

export function RiskBadge({
	level,
	className,
}: {
	level: Severity;
	className?: string;
}) {
	return (
		<span
			className={cx(
				"inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize leading-4",
				RISK_CHIP[level],
				className,
			)}
		>
			{level}
		</span>
	);
}

export function RiskDot({
	level,
	className,
}: {
	level: Severity;
	className?: string;
}) {
	return (
		<span
			className={cx(
				"inline-block size-2 rounded-full",
				RISK_TEXT[level].replace("text-", "bg-"),
				className,
			)}
		/>
	);
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
	variant?: "primary" | "outline" | "ghost";
	size?: "sm" | "md";
};

export function Button({
	variant = "outline",
	size = "sm",
	className,
	...props
}: ButtonProps) {
	const variants = {
		primary:
			"border-transparent bg-accent text-accent-ink shadow-[0_1px_0_rgb(255_255_255/0.25)_inset,0_6px_18px_-6px_var(--glow)] hover:bg-accent-hover",
		outline:
			"border-border bg-panel text-ink-soft shadow-panel hover:border-border-strong hover:text-ink",
		ghost:
			"border-transparent bg-transparent text-muted hover:bg-panel-muted hover:text-ink",
	};
	const sizes = { sm: "h-8 px-3 text-xs", md: "h-9 px-4 text-[13px]" };
	return (
		<button
			type="button"
			className={cx(
				"inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-[color,background-color,border-color,transform] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50",
				variants[variant],
				sizes[size],
				className,
			)}
			{...props}
		/>
	);
}

export function Avatar({
	name,
	size = 32,
	className,
}: {
	name: string;
	size?: number;
	className?: string;
}) {
	const hue =
		AVATAR_HUES[
			[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) %
				AVATAR_HUES.length
		];
	return (
		<span
			aria-hidden
			className={cx(
				"inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
				className,
			)}
			style={{
				width: size,
				height: size,
				fontSize: size * 0.36,
				background: `light-dark(hsl(${hue} 90% 93%), hsl(${hue} 70% 22%))`,
				color: `light-dark(hsl(${hue} 70% 32%), hsl(${hue} 95% 82%))`,
			}}
		>
			{initials(name)}
		</span>
	);
}

export function EmptyState({
	title,
	description,
	icon,
}: {
	title: string;
	description?: string;
	icon?: React.ReactNode;
}) {
	return (
		<div className="flex flex-col items-center justify-center gap-1 rounded-panel border border-dashed border-border-strong/70 bg-panel-muted/40 px-6 py-12 text-center">
			{icon ? <span className="mb-1 text-faint">{icon}</span> : null}
			<p className="text-sm font-medium text-ink-soft">{title}</p>
			{description ? (
				<p className="max-w-sm text-xs text-muted">{description}</p>
			) : null}
		</div>
	);
}

export function Skeleton({ className }: { className?: string }) {
	return (
		<div
			className={cx(
				"rounded-md bg-[linear-gradient(90deg,var(--panel-muted)_0%,var(--panel-sunken)_50%,var(--panel-muted)_100%)] bg-[length:200%_100%] [animation:shimmer_1.6s_linear_infinite]",
				className,
			)}
		/>
	);
}

export function FieldLabel({
	children,
	htmlFor,
}: {
	children: React.ReactNode;
	htmlFor?: string;
}) {
	return (
		<label
			htmlFor={htmlFor}
			className="text-[11px] font-medium tracking-wide text-muted uppercase"
		>
			{children}
		</label>
	);
}

export function Select<V extends string>({
	value,
	onChange,
	options,
	ariaLabel,
	className,
}: {
	value: V;
	onChange: (value: V) => void;
	options: Array<{ value: V; label: string }>;
	ariaLabel: string;
	className?: string;
}) {
	return (
		<select
			aria-label={ariaLabel}
			value={value}
			onChange={(event) => onChange(event.target.value as V)}
			className={cx(
				"h-8 rounded-lg border border-border bg-panel px-2 text-xs text-ink-soft transition-colors hover:border-border-strong focus:border-accent focus:outline-none",
				className,
			)}
		>
			{options.map((option) => (
				<option key={option.value} value={option.value}>
					{option.label}
				</option>
			))}
		</select>
	);
}
