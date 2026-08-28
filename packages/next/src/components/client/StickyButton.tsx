"use client";

import { usePathname } from "next/navigation";
import { Button, type ButtonItemClasses, type ButtonProps } from "./Button";
import { isNavLinkActive } from "./NavLink";
import { cn } from "./ItemForm/classes";

/** A button's own slots plus the bar it pins to on mobile. */
export type StickyButtonItemClasses = ButtonItemClasses &
	Partial<{ bar: string }>;

/**
 * The bar is only a bar below `sm`: `sm:contents` drops the wrapper out of the
 * layout entirely, so from that breakpoint up the button is an ordinary flex or
 * inline child of whatever holds it — which is the whole point of the
 * component, and why `Button`'s `full` width (`w-full sm:w-fit`) switches at the
 * same step.
 */
export const STICKY_BUTTON_DEFAULT_BAR_CLASS =
	"fixed inset-x-0 bottom-0 z-40 flex justify-center border-t border-foreground/10 bg-background p-4 sm:contents";

/**
 * Omitted `stickyOn` pins on every route; an empty list pins on none. Route
 * matching is {@link isNavLinkActive}'s — "/" exact, everything else its own
 * subtree — so the routes read the same here as they do in a nav.
 */
export function isStickyRoute(
	pathname: string | null,
	stickyOn?: string[],
): boolean {
	if (!stickyOn) return true;
	if (!pathname) return false;
	return stickyOn.some((route) => isNavLinkActive(pathname, route));
}

export type StickyButtonProps = ButtonProps & {
	/** Routes where this pins to the bottom of the viewport on mobile. */
	stickyOn?: string[];
	/**
	 * Reserves the bar's height in the flow. Wanted where the component sits at
	 * the end of a page (nothing should hide under the bar); not wanted in a
	 * header, where the bar's height is nowhere near the button's own place.
	 */
	spacer?: boolean;
	itemClasses?: StickyButtonItemClasses;
};

/**
 * One CTA that is an ordinary {@link Button} on desktop and a pinned
 * bottom-of-screen bar on mobile, per route. Width is owned here rather than
 * taken as a prop: pinned is always full-width (FT-02's mobile-only exception),
 * inline is always capped at its label.
 */
export function StickyButton({
	stickyOn,
	spacer = true,
	itemClasses,
	width: _width,
	...rest
}: StickyButtonProps) {
	const pathname = usePathname();
	const { bar, ...buttonClasses } = itemClasses ?? {};
	const button = rest as ButtonProps;

	if (!isStickyRoute(pathname, stickyOn)) {
		return <Button itemClasses={buttonClasses} {...button} />;
	}

	return (
		<>
			{spacer && <div className="h-20 sm:hidden" aria-hidden />}
			<div className={cn(STICKY_BUTTON_DEFAULT_BAR_CLASS, bar)}>
				<Button width="full" itemClasses={buttonClasses} {...button} />
			</div>
		</>
	);
}
