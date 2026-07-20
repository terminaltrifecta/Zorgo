import type { Menu } from "@zorgo/universal/utils/menuUtils";
import type { ItemVariant, MenuItem } from "@zorgo/universal/interfaces";

/** Franchise-level facts for the Restaurant node. Everything but `name` is
 *  optional so the schema degrades gracefully when a field is missing. */
export interface RestaurantInfo {
	name: string;
	url?: string;
	image?: string;
	description?: string;
	servesCuisine?: string[];
}

// cents -> "5.49" (schema.org Offer.price is a string in major currency units)
function priceString(cents: number): string {
	return (cents / 100).toFixed(2);
}

function variantOffer(variant: ItemVariant) {
	return {
		"@type": "Offer",
		price: priceString(variant.display_price ?? variant.price),
		priceCurrency: "USD",
	};
}

function menuItemNode(item: MenuItem) {
	const node: Record<string, unknown> = {
		"@type": "MenuItem",
		name: item.name,
	};
	if (item.description) node.description = item.description;
	// one Offer for a single price, an array when the item has size/variant prices
	const offers = item.variants.map(variantOffer);
	if (offers.length === 1) node.offers = offers[0];
	else if (offers.length > 1) node.offers = offers;
	return node;
}

/**
 * Builds a standalone schema.org JSON-LD object for a single menu item, for
 * embedding in that item's `/menu/[slug]` page `<head>`. Reuses `menuItemNode`
 * (the same node shape used inside the Restaurant menu) and adds the
 * `@context` a top-level node needs. Pure — safe to run at build time.
 */
export function buildMenuItemJsonLd(item: MenuItem) {
	return { "@context": "https://schema.org", ...menuItemNode(item) };
}

/**
 * Builds a schema.org Restaurant JSON-LD object from a prebuilt Menu and
 * franchise info. Categories become MenuSections; the items in each become
 * MenuItems. Pure — same inputs, same output — so it can run at prebuild time
 * and be embedded straight into the site's <head>.
 */
export function buildRestaurantJsonLd(menu: Menu, info: RestaurantInfo) {
	const hasMenuSection = menu.categories.map((category) => {
		const section: Record<string, unknown> = {
			"@type": "MenuSection",
			name: category.name,
		};
		const items = menu.items
			.filter((item) => item.category_id === category.category_id)
			.map(menuItemNode);
		if (items.length) section.hasMenuItem = items;
		return section;
	});

	const restaurant: Record<string, unknown> = {
		"@context": "https://schema.org",
		"@type": "Restaurant",
		name: info.name,
	};
	if (info.url) restaurant.url = info.url;
	if (info.image) restaurant.image = info.image;
	if (info.description) restaurant.description = info.description;
	if (info.servesCuisine?.length) restaurant.servesCuisine = info.servesCuisine;
	restaurant.hasMenu = {
		"@type": "Menu",
		name: "Menu",
		hasMenuSection,
	};

	return restaurant;
}
