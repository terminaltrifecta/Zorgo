"use client";

import Image from "next/image";
import Link from "next/link";
import type { MenuItem } from "@zorgo/universal/interfaces";
import type { Menu } from "@zorgo/universal/utils/menuUtils";
import { menuItemSlug } from "@zorgo/universal/utils/menuSlugs";
import { menuImageUrl } from "@zorgo/universal/utils/menuUtils";
import { ITEM_IMAGE_PREFIX } from "../../images";
import { buildMenuItemJsonLd } from "../../seo";
import { cn, money } from "./ItemForm/classes";

/** Per-slot Tailwind classes for a single item card. */
export type ItemCardItemClasses = Partial<{
	card: string;
	imageBox: string;
	image: string;
	placeholder: string;
	textContainer: string;
	name: string;
	price: string;
	oldPrice: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeItemCardItemClasses}.
 */
export const ITEM_CARD_DEFAULT_ITEM_CLASSES: Required<ItemCardItemClasses> = {
	card: "flex flex-col gap-4 no-underline hover:translate-y-[-2px] hover:opacity-75 transition-all duration-300",
	// Tailwind ships only aspect-square/aspect-video; 4:5 needs the arbitrary
	// form. The ratio is fixed on the box, not the image, so a card with no
	// photo occupies exactly the same space as one with.
	imageBox:
		"w-full aspect-[4/5] bg-background-recessed rounded-2xl overflow-hidden",
	image: "w-full h-full object-cover",
	placeholder:
		"w-full h-full flex items-center justify-center p-6 text-center text-2xl font-bold uppercase leading-tight opacity-40",
	textContainer: "flex flex-col opacity-75 px-4 w-full",
	name: "text-xl font-semibold",
	price: "text-lg",
	oldPrice: "text-lg line-through opacity-60",
};

export function mergeItemCardItemClasses(overrides?: ItemCardItemClasses) {
	const d = ITEM_CARD_DEFAULT_ITEM_CLASSES;
	return {
		card: cn(d.card, overrides?.card),
		imageBox: cn(d.imageBox, overrides?.imageBox),
		image: cn(d.image, overrides?.image),
		placeholder: cn(d.placeholder, overrides?.placeholder),
		textContainer: cn(d.textContainer, overrides?.textContainer),
		name: cn(d.name, overrides?.name),
		price: cn(d.price, overrides?.price),
		oldPrice: cn(d.oldPrice, overrides?.oldPrice),
	};
}

export type ItemCardProps = {
	itemClasses?: ItemCardItemClasses;
	/** Widest slot the card occupies, per breakpoint. */
	sizes?: string;
	priority?: boolean;
	/** Overrides the `/menu/[slug]` target — see {@link CategoryTiles}. */
	href?: string;
	/** Overrides the displayed name and the no-image tile's text. */
	label?: string;
	/** Emit this dish's MenuItem JSON-LD beside the card. Off by default: the
	 *  site-wide Restaurant node already carries every item under `hasMenu`. */
	jsonLd?: boolean;
} & ({ item: MenuItem } | { menu: Menu; bid: number });

/**
 * One clickable dish: photo (or a typographic tile when there is none), name,
 * price — linking to that item's page. Pass `item` directly, or `menu` + `bid`
 * to pick a base item out of the prebuilt menu.
 *
 * Renders nothing for a bid the menu does not contain.
 */
export function ItemCard({
	itemClasses,
	sizes = "(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw",
	priority,
	href,
	label,
	jsonLd,
	...source
}: ItemCardProps) {
	const item =
		"item" in source
			? source.item
			: source.menu.items.find((i) => i.base_item_id === source.bid);
	if (!item) return null;

	const slots = mergeItemCardItemClasses(itemClasses);
	const imageUrl = menuImageUrl(item.images?.[0]);
	// display_price is baked onto the variant by the SDK when a promo is live
	const variant = item.variants[0];
	const onSale =
		variant?.display_price != null && variant.display_price < variant.price;

	return (
		<Link
			href={href ?? `/menu/${menuItemSlug(item.name, item.base_item_id)}`}
			className={slots.card}
		>
			{jsonLd && (
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{
						__html: JSON.stringify(buildMenuItemJsonLd(item)),
					}}
				/>
			)}
			<div className={slots.imageBox}>
				{imageUrl ? (
					<Image
						src={imageUrl}
						alt={item.name}
						width={640}
						height={800}
						priority={priority}
						// Bucket fallbacks have no width variants to snap to.
						unoptimized={!imageUrl.startsWith(ITEM_IMAGE_PREFIX)}
						sizes={sizes}
						className={slots.image}
					/>
				) : (
					<span className={slots.placeholder}>{label ?? item.name}</span>
				)}
			</div>

			<div className={slots.textContainer}>
				<p className={slots.name}>{label ?? item.name}</p>
				{variant &&
					(onSale ? (
						<>
							<p className={slots.price}>
								{money(variant.display_price!)}
							</p>
							<p className={slots.oldPrice}>{money(variant.price)}</p>
						</>
					) : (
						<p className={slots.price}>{money(variant.price)}</p>
					))}
			</div>
		</Link>
	);
}
