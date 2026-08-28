import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./ItemForm/classes";

export type ButtonVariant = "primary" | "secondary";
/** "auto" caps the button at its label + padding (FT-02); "full" stretches, but only below the sm breakpoint — a button should never stretch to ~1200px for two words on desktop. */
export type ButtonWidth = "auto" | "full";

/** Per-slot Tailwind classes for a button. */
export type ButtonItemClasses = Partial<{
	base: string;
	primary: string;
	secondary: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeButtonItemClasses}.
 *
 * min-h-11 (44px) is Tailwind's stock h-11 step and also the standard
 * touch-target floor (MB-02) — no separate constant needed for it.
 *
 * Brand-specific button geometry (Zestia's pill radius, uppercase Gotham Black,
 * wider tracking) is a per-site decision, so it goes through `itemClasses` at
 * the call site rather than into this default — every value the Zestia guide
 * names has an exact stock Tailwind step (`rounded-full`, `font-black`,
 * `tracking-wider`, `px-6`, `py-3`), so no arbitrary value is needed for it.
 */
export const BUTTON_DEFAULT_ITEM_CLASSES: Required<ButtonItemClasses> = {
	base: "inline-flex min-h-11 items-center justify-center rounded-xl px-6 py-3 text-base font-semibold transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-50",
	primary: "bg-primary text-primary-foreground hover:bg-primary/80",
	secondary: "bg-background-elevated text-foreground hover:bg-background-recessed",
};

export function mergeButtonItemClasses(overrides?: ButtonItemClasses) {
	const d = BUTTON_DEFAULT_ITEM_CLASSES;
	return {
		base: cn(d.base, overrides?.base),
		primary: cn(d.primary, overrides?.primary),
		secondary: cn(d.secondary, overrides?.secondary),
	};
}

/** FT-02's width rule as a pure decision: only "full" may stretch, and only on mobile. */
export function buttonWidthClass(width: ButtonWidth): string {
	return width === "full" ? "w-full sm:w-fit" : "w-fit";
}

type SharedProps = {
	variant?: ButtonVariant;
	width?: ButtonWidth;
	itemClasses?: ButtonItemClasses;
	children: ReactNode;
};

export type ButtonProps = SharedProps &
	(
		| ({ href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className">)
		| ({ href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">)
	);

/** One clickable action: a link when `href` is passed, a `<button>` otherwise. Same width/variant rules either way. */
export function Button({
	variant = "primary",
	width = "auto",
	itemClasses,
	children,
	href,
	...rest
}: ButtonProps) {
	const slots = mergeButtonItemClasses(itemClasses);
	const className = cn(slots.base, slots[variant], buttonWidthClass(width));

	if (href !== undefined) {
		return (
			<Link
				href={href}
				className={className}
				{...(rest as Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className">)}
			>
				{children}
			</Link>
		);
	}
	return (
		<button
			type="button"
			className={className}
			{...(rest as Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">)}
		>
			{children}
		</button>
	);
}
