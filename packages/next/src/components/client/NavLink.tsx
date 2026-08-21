"use client";

import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cn } from "./ItemForm/classes";

/** Per-slot Tailwind classes for a nav link. */
export type NavLinkItemClasses = Partial<{
	base: string;
	active: string;
	inactive: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeNavLinkItemClasses}.
 *
 * NV-01: links default to `text-foreground` (the derived near-black/near-white
 * token every franchise already gets), not a second hardcoded gray — the
 * checklist's "near-black" is what that token already resolves to on a light
 * background. Red is reserved for hover/active so the one red "Order Online"
 * pill stays the visually distinct primary action.
 */
export const NAV_LINK_DEFAULT_ITEM_CLASSES: Required<NavLinkItemClasses> = {
	base: "relative inline-flex min-h-11 items-center px-1 text-base font-medium transition-colors duration-200",
	inactive: "text-foreground hover:text-primary",
	active:
		"text-primary after:absolute after:-bottom-1 after:left-0 after:right-0 after:h-0.5 after:rounded-full after:bg-primary",
};

export function mergeNavLinkItemClasses(overrides?: NavLinkItemClasses) {
	const d = NAV_LINK_DEFAULT_ITEM_CLASSES;
	return {
		base: cn(d.base, overrides?.base),
		inactive: cn(d.inactive, overrides?.inactive),
		active: cn(d.active, overrides?.active),
	};
}

/**
 * NV-02: the current page gets the active indicator, nothing else does.
 * "/" gets an exact match — every pathname starts with "/", so a prefix match
 * would leave the home link permanently active. Everything else is a prefix
 * match so a link to /menu also lights up on /menu/gyro.
 */
export function isNavLinkActive(pathname: string, href: string): boolean {
	if (href === "/") return pathname === "/";
	return pathname === href || pathname.startsWith(`${href}/`);
}

export type NavLinkProps = {
	href: string;
	itemClasses?: NavLinkItemClasses;
	children: ReactNode;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className">;

/** A header nav link: near-black by default, red on hover or on the active page, with an active-page indicator. */
export function NavLink({ href, itemClasses, children, ...rest }: NavLinkProps) {
	const pathname = usePathname();
	const slots = mergeNavLinkItemClasses(itemClasses);
	const active = isNavLinkActive(pathname, href);
	return (
		<Link href={href} className={cn(slots.base, active ? slots.active : slots.inactive)} {...rest}>
			{children}
		</Link>
	);
}
