import type { Menu } from "@zorgo/universal/utils/menuUtils";
import type { ItemVariant, Location, MenuItem } from "@zorgo/universal/interfaces";
import { wallTime } from "@zorgo/universal/utils/locationOrderingAvailability";

/** Franchise-level facts for the Restaurant node. Everything but `name` is
 *  optional so the schema degrades gracefully when a field is missing. */
export interface RestaurantInfo {
	name: string;
	url?: string;
	image?: string;
	description?: string;
	servesCuisine?: string[];
	/** Public locations from `lib/generated/locations.ts`. One location's facts
	 *  land on the Restaurant node itself; several become linked branches. */
	locations?: Location[];
}

const DAYS = [
	"Monday",
	"Tuesday",
	"Wednesday",
	"Thursday",
	"Friday",
	"Saturday",
	"Sunday",
] as const;

/** Stable node ids so the parent and its branches can reference each other. */
function restaurantId(info: RestaurantInfo) {
	return `${info.url ?? ""}#restaurant`;
}
function branchId(info: RestaurantInfo, location: Location) {
	return `${info.url ?? ""}#location-${location.location_id}`;
}

/**
 * One OpeningHoursSpecification per distinct weekly window, with the days that
 * share it grouped into `dayOfWeek`. Days with no hours set are simply absent,
 * which is how schema.org expresses "closed".
 */
export function openingHoursSpecification(location: Location) {
	const byWindow = new Map<string, string[]>();
	for (const day of DAYS) {
		const key = day.toLowerCase();
		const open = location[`${key}_open` as keyof Location] as string | undefined;
		const close = location[`${key}_close` as keyof Location] as string | undefined;
		if (!open || !close) continue;
		const window = `${wallTime(open)}|${wallTime(close)}`;
		byWindow.set(window, [...(byWindow.get(window) ?? []), `https://schema.org/${day}`]);
	}

	return [...byWindow].map(([window, dayOfWeek]) => {
		const [opens, closes] = window.split("|");
		return { "@type": "OpeningHoursSpecification", dayOfWeek, opens, closes };
	});
}

/**
 * `123 Main St, Springfield, IL 62704` — street, city, two-letter state, ZIP,
 * with an optional +4 and an optional trailing country. Anchored at both ends
 * and deliberately strict: everything before the last two commas is the street,
 * so a unit ("… Ste 4, Springfield, IL 62704") still parses.
 */
const US_ADDRESS = /^(.+),\s*([^,]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)(?:,\s*USA?)?$/;

/**
 * schema.org accepts `address` as either Text or a PostalAddress node, but
 * Google's LocalBusiness rich results only read the structured form — a bare
 * string means the branch nodes never qualify.
 *
 * `address` is still one staff-typed column, so this parses rather than reads,
 * and it only parses what it can prove: a string that does not match the US
 * shape exactly falls back to the Text form it has always shipped. A wrong
 * `addressRegion` in structured data is worse than no `addressRegion` — it is a
 * fact we are asserting to Google — so the regex declines rather than guesses.
 *
 * ponytail: US-only, because every franchise is. Drop the fallback and read real
 * columns the day `locations` stores the parts separately.
 */
function postalAddress(address: string): Record<string, unknown> | string {
	const match = US_ADDRESS.exec(address.trim());
	if (!match) return address;
	const [, streetAddress, addressLocality, addressRegion, postalCode] = match;
	// Unreachable — all four groups are required by the pattern — but under
	// noUncheckedIndexedAccess a capture is `string | undefined`, and declining
	// is already what this function does when it cannot prove the shape.
	if (!streetAddress || !addressLocality || !addressRegion || !postalCode) return address;
	return {
		"@type": "PostalAddress",
		streetAddress: streetAddress.trim(),
		addressLocality: addressLocality.trim(),
		addressRegion,
		postalCode,
		addressCountry: "US",
	};
}

/** address / geo / telephone / hours — the facts shared by the single-location
 *  Restaurant node and every branch node. */
function locationFacts(location: Location) {
	const facts: Record<string, unknown> = {};
	if (location.address) facts.address = postalAddress(location.address);
	if (location.phone) facts.telephone = location.phone;
	if (location.lat != null && location.lng != null) {
		facts.geo = {
			"@type": "GeoCoordinates",
			latitude: location.lat,
			longitude: location.lng,
		};
	}
	const hours = openingHoursSpecification(location);
	if (hours.length) facts.openingHoursSpecification = hours;
	return facts;
}

/**
 * The branch node for one location, for that location's page. Carries the same
 * address/geo/hours facts as the parent and links back to it via
 * `parentOrganization`. Pure — safe to run at build time.
 */
export function buildLocationJsonLd(location: Location, info: RestaurantInfo) {
	const node: Record<string, unknown> = {
		"@context": "https://schema.org",
		"@type": "Restaurant",
		"@id": branchId(info, location),
		name: `${info.name} — ${location.name}`,
		parentOrganization: { "@id": restaurantId(info) },
		...locationFacts(location),
	};
	if (info.image) node.image = info.image;
	return node;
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

	// A single-location franchise *is* its storefront, so its facts belong on
	// the Restaurant node. Several locations get referenced as branches instead
	// — the full branch nodes live on the location pages, not duplicated here.
	const locations = info.locations ?? [];
	if (locations.length === 1) {
		Object.assign(restaurant, locationFacts(locations[0]!));
	} else if (locations.length > 1) {
		restaurant["@id"] = restaurantId(info);
		restaurant.subOrganization = locations.map((location) => ({
			"@type": "Restaurant",
			"@id": branchId(info, location),
			name: location.name,
		}));
	}

	restaurant.hasMenu = {
		"@type": "Menu",
		name: "Menu",
		hasMenuSection,
	};

	return restaurant;
}
