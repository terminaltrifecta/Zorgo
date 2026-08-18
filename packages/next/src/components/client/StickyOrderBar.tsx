"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "./ItemForm/classes";

/** Per-slot Tailwind classes for the sticky order bar. */
export type StickyOrderBarItemClasses = Partial<{
	root: string;
	link: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeStickyOrderBarItemClasses}.
 */
export const STICKY_ORDER_BAR_DEFAULT_ITEM_CLASSES: Required<StickyOrderBarItemClasses> =
	{
		root: "fixed inset-x-0 bottom-0 z-40 p-4 bg-background-elevated border-t-3 border-foreground/10 md:hidden",
		link: "flex w-full items-center justify-center rounded-sm bg-primary px-8 py-4 text-base font-bold uppercase tracking-widest text-primary-foreground",
	};

export function mergeStickyOrderBarItemClasses(
	overrides?: StickyOrderBarItemClasses,
) {
	const d = STICKY_ORDER_BAR_DEFAULT_ITEM_CLASSES;
	return {
		root: cn(d.root, overrides?.root),
		link: cn(d.link, overrides?.link),
	};
}

/** A path is hidden by its own route and everything under it. */
export function stickyOrderBarHidden(
	pathname: string | null,
	hideOn: string[],
): boolean {
	if (!pathname) return false;
	return hideOn.some(
		(path) => pathname === path || pathname.startsWith(`${path}/`),
	);
}

export type StickyOrderBarProps = {
	href?: string;
	label?: string;
	/** Routes the bar stays out of — it would sit on top of their own CTA. */
	hideOn?: string[];
	itemClasses?: StickyOrderBarItemClasses;
};

/**
 * Persistent mobile ordering CTA. Renders a spacer in the flow beside the fixed
 * bar so the page's last content is not left underneath it.
 */
export function StickyOrderBar({
	href = "/menu",
	label = "Start your order",
	hideOn = ["/checkout"],
	itemClasses,
}: StickyOrderBarProps) {
	const pathname = usePathname();
	if (stickyOrderBarHidden(pathname, hideOn)) return null;

	const slots = mergeStickyOrderBarItemClasses(itemClasses);

	return (
		<>
			<div className="h-20 md:hidden" aria-hidden />
			<div className={slots.root}>
				<Link href={href} className={slots.link}>
					{label}
				</Link>
			</div>
		</>
	);
}
