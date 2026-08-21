import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "./ItemForm/classes";

export type PageHeroSize = "sm" | "md" | "lg";

/** Per-slot Tailwind classes for a page hero. */
export type PageHeroItemClasses = Partial<{
	container: string;
	imageBox: string;
	image: string;
	titleContainer: string;
	title: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergePageHeroItemClasses}.
 */
export const PAGE_HERO_DEFAULT_ITEM_CLASSES: Required<PageHeroItemClasses> = {
	container: "relative w-full overflow-hidden rounded-b-3xl bg-background-recessed",
	imageBox: "absolute inset-0",
	image: "object-cover",
	titleContainer: "relative flex h-full items-end p-6 sm:p-10",
	title: "text-background drop-shadow-lg",
};

export function mergePageHeroItemClasses(overrides?: PageHeroItemClasses) {
	const d = PAGE_HERO_DEFAULT_ITEM_CLASSES;
	return {
		container: cn(d.container, overrides?.container),
		imageBox: cn(d.imageBox, overrides?.imageBox),
		image: cn(d.image, overrides?.image),
		titleContainer: cn(d.titleContainer, overrides?.titleContainer),
		title: cn(d.title, overrides?.title),
	};
}

/**
 * HD-01/02: a real height scale instead of the ~240px letterbox every hero on
 * the old site collapsed to (which read as a divider, not a hero). Tailwind's
 * default spacing scale only — no arbitrary pixel/vh values, which is the
 * exact smell this checklist exists to cure.
 */
export function heroHeightClass(size: PageHeroSize): string {
	switch (size) {
		case "sm":
			return "h-64 sm:h-72";
		case "lg":
			return "h-96 sm:h-128";
		case "md":
		default:
			return "h-80 sm:h-96";
	}
}

/**
 * MB-03: a title over a small hero needs its own mobile step, not the desktop
 * size scaled down with `clamp()` — each size gets a dedicated mobile/desktop
 * pair from the type scale.
 */
export function heroTitleTypeClass(size: PageHeroSize): string {
	switch (size) {
		case "sm":
			return "text-3xl sm:text-4xl font-extrabold";
		case "lg":
			return "text-5xl sm:text-7xl font-extrabold";
		case "md":
		default:
			return "text-4xl sm:text-6xl font-extrabold";
	}
}

export type PageHeroProps = {
	size?: PageHeroSize;
	image: { src: string; alt: string };
	/** HD-03: photography carries the top of the page by default. Pass a title only for the rare page that needs text over the hero. */
	title?: ReactNode;
	priority?: boolean;
	itemClasses?: PageHeroItemClasses;
};

/** A page-top hero: an art-directed photo with a defined bottom edge and, by default, no title competing with it. */
export function PageHero({ size = "md", image, title, priority, itemClasses }: PageHeroProps) {
	const slots = mergePageHeroItemClasses(itemClasses);
	return (
		<div className={cn(slots.container, heroHeightClass(size))}>
			<div className={slots.imageBox}>
				<Image
					src={image.src}
					alt={image.alt}
					fill
					priority={priority}
					sizes="100vw"
					className={slots.image}
				/>
			</div>
			{title && (
				<div className={slots.titleContainer}>
					<h1 className={cn(slots.title, heroTitleTypeClass(size))}>{title}</h1>
				</div>
			)}
		</div>
	);
}
