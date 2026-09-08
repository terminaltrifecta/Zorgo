import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "./ItemForm/classes";

/** Per-slot Tailwind classes for a photo + copy section. */
export type PhotoBlockItemClasses = Partial<{
	container: string;
	imageBox: string;
	image: string;
	textContainer: string;
	eyebrow: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergePhotoBlockItemClasses}.
 *
 * Promoted out of zestia's local `PhotoBlock` (ZOR-402 follow-up): the layout,
 * image treatment and eyebrow slot were already copy-free, so every site gets
 * them; a franchise-specific look (color, radius, aspect) goes through
 * `itemClasses` the same way `Section`/`PageHero` already do.
 */
export const PHOTO_BLOCK_DEFAULT_ITEM_CLASSES: Required<PhotoBlockItemClasses> = {
	container: "grid items-start gap-8 md:grid-cols-5",
	imageBox:
		"relative aspect-4/5 overflow-hidden rounded-3xl bg-background-recessed md:col-span-2",
	image: "object-cover",
	textContainer: "flex flex-col gap-6 md:col-span-3",
	eyebrow: "text-sm font-semibold uppercase tracking-wide text-primary",
};

export function mergePhotoBlockItemClasses(overrides?: PhotoBlockItemClasses) {
	const d = PHOTO_BLOCK_DEFAULT_ITEM_CLASSES;
	return {
		container: cn(d.container, overrides?.container),
		imageBox: cn(d.imageBox, overrides?.imageBox),
		image: cn(d.image, overrides?.image),
		textContainer: cn(d.textContainer, overrides?.textContainer),
		eyebrow: cn(d.eyebrow, overrides?.eyebrow),
	};
}

export type PhotoBlockProps = {
	/** e.g. "Our food" — rendered above `children` in the text column. */
	eyebrow: string;
	src: string;
	alt: string;
	/** Which side the photo sits on at `md:` and up. Default true (photo left). */
	imageFirst?: boolean;
	itemClasses?: PhotoBlockItemClasses;
	children: ReactNode;
};

/**
 * A page section pairing one photo with a header + paragraph column.
 *
 * The eyebrow lives in the text column (not `<Section>`'s own eyebrow slot)
 * so it always sits directly above the point it labels, never floating over
 * the image half of the row when `imageFirst` flips it to the other side.
 */
export function PhotoBlock({
	eyebrow,
	src,
	alt,
	imageFirst = true,
	itemClasses,
	children,
}: PhotoBlockProps) {
	const slots = mergePhotoBlockItemClasses(itemClasses);
	return (
		<div className={slots.container}>
			<div className={cn(slots.imageBox, imageFirst ? "md:order-1" : "md:order-2")}>
				{/* Extension-less `/images/...`: prebuild encoded a width ladder from
				    assets/images/, and the custom loader picks the rung. */}
				<Image
					src={src}
					alt={alt}
					fill
					sizes="(min-width: 768px) 40vw, 100vw"
					className={slots.image}
				/>
			</div>
			<div className={cn(slots.textContainer, imageFirst ? "md:order-2" : "md:order-1")}>
				<p className={slots.eyebrow}>{eyebrow}</p>
				{children}
			</div>
		</div>
	);
}
