import { cx } from "@/design-system/ui";

export function PageHeader({
	title,
	description,
	actions,
	eyebrow,
}: {
	title: string;
	description?: string;
	actions?: React.ReactNode;
	eyebrow?: string;
}) {
	return (
		<div className="flex flex-wrap items-end justify-between gap-4 px-5 pt-7 pb-5 md:px-8">
			<div className="min-w-0 [animation:rise_480ms_var(--ease-out-expo)_both]">
				{eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
				<h1 className="display text-[34px] text-ink md:text-[44px]">{title}</h1>
				{description ? (
					<p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">
						{description}
					</p>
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
	return (
		<div className={cx("px-5 pt-1 pb-8 md:px-8", className)}>{children}</div>
	);
}

export function SceneHeading({
	eyebrow,
	title,
	action,
}: {
	eyebrow: string;
	title: string;
	action?: React.ReactNode;
}) {
	return (
		<div className="flex flex-wrap items-end justify-between gap-3 border-t border-border pt-8 pb-5">
			<div>
				<p className="eyebrow">{eyebrow}</p>
				<h2 className="display mt-1.5 text-[30px] leading-none text-ink md:text-[36px]">{title}</h2>
			</div>
			{action}
		</div>
	);
}
