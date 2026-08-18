import Image from "next/image";
import { cn } from "./ItemForm/classes";

/**
 * One site-authored photo, served from the site's own `public/`. These are not
 * in the data pipeline — unlike item photos there is no prebuild step that
 * localizes them.
 */
export type GalleryImage = { src: string; alt: string };

/** Per-slot Tailwind classes for the photo gallery. */
export type GalleryItemClasses = Partial<{
	section: string;
	title: string;
	list: string;
	figure: string;
	image: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeGalleryItemClasses}.
 */
export const GALLERY_DEFAULT_ITEM_CLASSES: Required<GalleryItemClasses> = {
	section: "flex flex-col gap-8",
	// Wrapping + growing rather than a fixed column count: three photos fill
	// the row instead of leaving a gap where the fourth would go.
	list: "flex flex-wrap gap-4",
	figure:
		"relative grow basis-64 aspect-[4/5] overflow-hidden rounded-2xl bg-background-recessed",
	title: "text-4xl font-bold uppercase tracking-tight",
	image: "object-cover",
};

export function mergeGalleryItemClasses(overrides?: GalleryItemClasses) {
	const d = GALLERY_DEFAULT_ITEM_CLASSES;
	return {
		section: cn(d.section, overrides?.section),
		title: cn(d.title, overrides?.title),
		list: cn(d.list, overrides?.list),
		figure: cn(d.figure, overrides?.figure),
		image: cn(d.image, overrides?.image),
	};
}

export type GalleryProps = {
	images: GalleryImage[];
	title?: string;
	/** Widest slot one photo occupies, per breakpoint. */
	sizes?: string;
	itemClasses?: GalleryItemClasses;
};

/**
 * Interior and food photos, authored by the site under `public/`. The row
 * grows to fill whatever it is given, so two photos read as deliberate rather
 * than as ten that failed to load.
 */
export function Gallery({
	images,
	title,
	sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
	itemClasses,
}: GalleryProps) {
	if (images.length === 0) return null;

	const slots = mergeGalleryItemClasses(itemClasses);

	return (
		<section className={slots.section}>
			{title && <h2 className={slots.title}>{title}</h2>}
			<div className={slots.list}>
				{images.map((image) => (
					<figure key={image.src} className={slots.figure}>
						<Image
							src={image.src}
							alt={image.alt}
							fill
							sizes={sizes}
							className={slots.image}
						/>
					</figure>
				))}
			</div>
		</section>
	);
}
