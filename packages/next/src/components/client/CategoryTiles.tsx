"use client";

import type { Menu } from "@zorgo/universal/utils/menuUtils";
import { menuItemNameToSlug } from "@zorgo/universal/utils/menuSlugs";
import { menuImageUrl } from "@zorgo/universal/utils/menuUtils";
import { cn } from "./ItemForm/classes";
import { ItemCard, type ItemCardItemClasses } from "./ItemCard";

/** Per-slot Tailwind classes for the category tile grid. */
export type CategoryTilesItemClasses = Partial<{
	baseContainer: string;
	title: string;
	tiles: string;
	tile: string;
	tileImage: string;
	tileName: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeCategoryTilesItemClasses}.
 */
export const CATEGORY_TILES_DEFAULT_ITEM_CLASSES: Required<CategoryTilesItemClasses> =
	{
		baseContainer: "flex flex-col gap-8",
		title: "text-4xl font-bold",
		tiles: "grid grid-cols-2 gap-6 md:grid-cols-4 md:gap-8",
		tile: "",
		tileImage: "aspect-square",
		tileName: "",
	};

export function mergeCategoryTilesItemClasses(
	overrides?: CategoryTilesItemClasses,
) {
	const d = CATEGORY_TILES_DEFAULT_ITEM_CLASSES;
	return {
		baseContainer: cn(d.baseContainer, overrides?.baseContainer),
		title: cn(d.title, overrides?.title),
		tiles: cn(d.tiles, overrides?.tiles),
		tile: cn(d.tile, overrides?.tile),
		tileImage: cn(d.tileImage, overrides?.tileImage),
		tileName: cn(d.tileName, overrides?.tileName),
	};
}

/** The `/menu#pizzas` anchor for a category — the same id the menu page's
 *  category sections carry. */
export function categoryAnchor(name: string) {
	return `#${menuItemNameToSlug(name)}`;
}

/** Category slots mapped onto an ItemCard's own slots. The price is hidden
 *  rather than switched off with a prop: a tile borrows a dish's photo, and
 *  that dish's price does not describe the category. */
function tileClasses(
	slots: ReturnType<typeof mergeCategoryTilesItemClasses>,
): ItemCardItemClasses {
	return {
		card: slots.tile,
		imageBox: slots.tileImage,
		name: slots.tileName,
		price: "hidden",
		oldPrice: "hidden",
	};
}

export type CategoryTilesProps = {
	menu: Menu;
	title?: string;
	/** Menu page the anchors point at. */
	menuHref?: string;
	itemClasses?: CategoryTilesItemClasses;
	sizes?: string;
	/** Tiles to show, catering excluded. Categories arrive popularity-ranked, so this is the top N by orders. */
	maxTiles?: number;
};

/**
 * One tile per menu category, linking to that category on the menu page. Each
 * tile borrows the photo of the first item in the category that has one, so a
 * category of photo-less items still renders as a typographic tile.
 *
 * Catering never gets a tile (it's a separate flow, not a browsing category),
 * and the rest is capped at `maxTiles` — the menu already carries categories
 * most-ordered first, so this is simply the top N.
 *
 * Empty categories are skipped; nothing renders when none are left.
 */
export function CategoryTiles({
	menu,
	title,
	menuHref = "/menu",
	itemClasses,
	sizes = "(min-width: 768px) 25vw, 50vw",
	maxTiles = 4,
}: CategoryTilesProps) {
	const slots = mergeCategoryTilesItemClasses(itemClasses);
	const card = tileClasses(slots);

	const tiles = menu.categories
		.filter((category) => !category.is_catering)
		.flatMap((category) => {
			const items = menu.items.filter(
				(item) => item.category_id === category.category_id,
			);
			const item = items.find((i) => menuImageUrl(i.images?.[0])) ?? items[0];
			return item ? [{ category, item }] : [];
		})
		.slice(0, maxTiles);
	if (!tiles.length) return null;

	return (
		<section className={slots.baseContainer}>
			{title && <h2 className={slots.title}>{title}</h2>}
			<div className={slots.tiles}>
				{tiles.map(({ category, item }) => (
					<ItemCard
						key={category.category_id}
						item={item}
						href={`${menuHref}${categoryAnchor(category.name)}`}
						label={category.name}
						itemClasses={card}
						sizes={sizes}
					/>
				))}
			</div>
		</section>
	);
}
