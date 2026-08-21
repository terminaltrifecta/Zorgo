import type { ReactNode } from "react";
import { cn } from "./ItemForm/classes";

/** Per-slot Tailwind classes for a page section. */
export type SectionItemClasses = Partial<{
	container: string;
	eyebrow: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeSectionItemClasses}.
 *
 * SP-01/02: one spacing scale and one container width for every section, so
 * left edges line up while scrolling instead of each section picking its own.
 * SP-03: the eyebrow gets full padding above (it's the top of a new section)
 * and a tight gap below (it labels what follows, not what came before).
 */
export const SECTION_DEFAULT_ITEM_CLASSES: Required<SectionItemClasses> = {
	container: "mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8",
	eyebrow: "mb-2 text-sm font-semibold uppercase tracking-wide text-primary",
};

export function mergeSectionItemClasses(overrides?: SectionItemClasses) {
	const d = SECTION_DEFAULT_ITEM_CLASSES;
	return {
		container: cn(d.container, overrides?.container),
		eyebrow: cn(d.eyebrow, overrides?.eyebrow),
	};
}

export type SectionProps = {
	itemClasses?: SectionItemClasses;
	/** e.g. "BY DEFAULT, OUR TRUCK INCLUDES" — rendered above `children`, inside the same padded container so it never floats free of what it labels. */
	eyebrow?: ReactNode;
	children: ReactNode;
	id?: string;
};

/** One page section: consistent container width and vertical rhythm, with an optional eyebrow label. */
export function Section({ itemClasses, eyebrow, children, id }: SectionProps) {
	const slots = mergeSectionItemClasses(itemClasses);
	return (
		<section id={id} className={slots.container}>
			{eyebrow && <p className={slots.eyebrow}>{eyebrow}</p>}
			{children}
		</section>
	);
}
