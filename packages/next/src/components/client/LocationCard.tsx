"use client";

import Link from "next/link";
import { MapPin, Phone, Store } from "lucide-react";
import type { Location } from "@zorgo/universal/interfaces";
import { buildLocationJsonLd, type RestaurantInfo } from "../../seo";
import { OpenStatus } from "./OpenStatus";
import { cn } from "./ItemForm/classes";

/** Per-slot Tailwind classes for a location card and the section that lists them. */
export type LocationCardItemClasses = Partial<{
	section: string;
	title: string;
	grid: string;
	card: string;
	cardWide: string;
	body: string;
	header: string;
	name: string;
	status: string;
	rows: string;
	row: string;
	rowIcon: string;
	rowText: string;
	map: string;
	mapFrame: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeLocationCardItemClasses}.
 */
export const LOCATION_CARD_DEFAULT_ITEM_CLASSES: Required<LocationCardItemClasses> =
	{
		section: "flex flex-col gap-8",
		title: "text-4xl font-bold uppercase tracking-tight",
		// The track shape comes from `locationGridClass` — a card carrying a map is
		// too wide to share a row, so the two cases cannot both live in one default.
		grid: "grid gap-6",
		card: "flex flex-col overflow-hidden rounded-lg border border-foreground/15 bg-background-elevated",
		cardWide: "md:flex-row",
		body: "flex flex-1 flex-col",
		header: "flex flex-col gap-2 p-6",
		name: "text-2xl font-bold leading-tight",
		status: "text-sm",
		rows: "flex flex-col divide-y divide-foreground/10 border-t border-foreground/10",
		row: "flex items-center gap-3 px-6 py-4 text-left no-underline hover:bg-foreground/5 transition-colors duration-300",
		rowIcon: "size-5 shrink-0 opacity-60",
		rowText: "whitespace-pre-line",
		map: "relative min-h-72 w-full border-t border-foreground/10 md:min-h-80 md:w-1/2 md:shrink-0 md:border-t-0 md:border-l",
		mapFrame: "absolute inset-0 size-full",
	};

export function mergeLocationCardItemClasses(
	overrides?: LocationCardItemClasses,
) {
	const d = LOCATION_CARD_DEFAULT_ITEM_CLASSES;
	return {
		section: cn(d.section, overrides?.section),
		title: cn(d.title, overrides?.title),
		grid: cn(d.grid, overrides?.grid),
		card: cn(d.card, overrides?.card),
		cardWide: cn(d.cardWide, overrides?.cardWide),
		body: cn(d.body, overrides?.body),
		header: cn(d.header, overrides?.header),
		name: cn(d.name, overrides?.name),
		status: cn(d.status, overrides?.status),
		rows: cn(d.rows, overrides?.rows),
		row: cn(d.row, overrides?.row),
		rowIcon: cn(d.rowIcon, overrides?.rowIcon),
		rowText: cn(d.rowText, overrides?.rowText),
		map: cn(d.map, overrides?.map),
		mapFrame: cn(d.mapFrame, overrides?.mapFrame),
	};
}

/** Coordinates win over the staff-typed address string when both are set. */
function mapQuery(location: Location): string | undefined {
	return location.lat != null && location.lng != null
		? `${location.lat},${location.lng}`
		: location.address;
}

/**
 * The map pane's `src` and the address row's `href`, which are not the same URL
 * and cannot be derived from each other:
 *
 * - A site-supplied `mapUrl` is normally a share link to the real Place listing
 *   — reviews, photos, the pin on the right unit of a shared plaza. Google turns
 *   any such link into an iframe with `output=embed`, and a `/maps/embed?pb=`
 *   URL already is one. That form has no place page behind it, so it is a `src`
 *   only and the row falls back to the coordinate search.
 * - With no `mapUrl` the pane is derived from the address (or coordinates), which
 *   is enough for "where is it" and needs no API key. `null` is the one way to
 *   say "no map here" — `undefined` cannot be, since that is also what a caller
 *   passing nothing sends.
 */
export function locationMap(
	location: Location,
	mapUrl?: string | null,
): { src?: string; href?: string } {
	const query = mapQuery(location);
	const search = query
		? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
		: undefined;

	if (mapUrl === null) return { href: search };
	if (!mapUrl) {
		return {
			src: query
				? `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`
				: undefined,
			href: search,
		};
	}
	if (mapUrl.includes("/maps/embed")) return { src: mapUrl, href: search };
	return {
		src: `${mapUrl}${mapUrl.includes("?") ? "&" : "?"}output=embed`,
		href: mapUrl,
	};
}

/** A card carrying a map takes the full container width; a plain one shares an auto-fit row. */
export function locationGridClass(wide: boolean): string {
	return wide
		? "grid-cols-1"
		: "justify-center [grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),22rem))]";
}

export type LocationCardProps = {
	location: Location | null | undefined;
	/** That location's own page, when the site has one. */
	href?: string;
	/**
	 * This location on Google Maps — a share link to its Place listing, or an
	 * embed URL. Omitted, the card derives one from the address; `null` drops
	 * the map pane and keeps the narrow card.
	 */
	mapUrl?: string | null;
	/** Pins the open/closed clock — see {@link OpenStatus}. */
	now?: Date;
	/**
	 * Franchise facts. Supplied, the card also emits this location's branch
	 * JSON-LD — only worth doing on the page that *is* this location's, since
	 * the parent node already carries a lone location's facts.
	 */
	info?: RestaurantInfo;
	itemClasses?: LocationCardItemClasses;
};

/**
 * One location: name and live open/closed up top, then a stack of tappable
 * rows — address opens the map, phone dials, and the last row leads to that
 * location's page — beside a map of where it actually is. Every field is
 * optional in the data, so each row drops out on its own rather than leaving an
 * empty line behind.
 */
export function LocationCard({
	location,
	href,
	mapUrl,
	now,
	info,
	itemClasses,
}: LocationCardProps) {
	if (!location) return null;

	const slots = mergeLocationCardItemClasses(itemClasses);
	const map = locationMap(location, mapUrl);

	return (
		<article className={cn(slots.card, map.src && slots.cardWide)}>
			{info && (
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{
						__html: JSON.stringify(buildLocationJsonLd(location, info)),
					}}
				/>
			)}
			<div className={slots.body}>
				<div className={slots.header}>
					<h3 className={slots.name}>{location.name}</h3>
					<OpenStatus
						location={location}
						now={now}
						itemClasses={{ root: slots.status }}
					/>
				</div>
				{(location.address || location.phone || href) && (
					<div className={slots.rows}>
						{location.address && (
							<a
								className={slots.row}
								href={map.href}
								target="_blank"
								rel="noreferrer"
							>
								<MapPin className={slots.rowIcon} aria-hidden />
								<span className={slots.rowText}>{location.address}</span>
							</a>
						)}
						{location.phone && (
							<a className={slots.row} href={`tel:${location.phone}`}>
								<Phone className={slots.rowIcon} aria-hidden />
								<span className={slots.rowText}>{location.phone}</span>
							</a>
						)}
						{href && (
							<Link className={slots.row} href={href}>
								<Store className={slots.rowIcon} aria-hidden />
								<span className={slots.rowText}>Store details</span>
							</Link>
						)}
					</div>
				)}
			</div>
			{map.src && (
				<div className={slots.map}>
					{/* lazy: three of these on a locations page is three map loads —
					    deferring them keeps the page's own paint off Google's critical
					    path. */}
					<iframe
						src={map.src}
						title={`Map of ${location.name}`}
						loading="lazy"
						referrerPolicy="no-referrer-when-downgrade"
						className={slots.mapFrame}
					/>
				</div>
			)}
		</article>
	);
}

export type LocationsSectionProps = Omit<
	LocationCardProps,
	"location" | "href" | "mapUrl"
> & {
	locations: Location[];
	title?: string;
	/** Builds each card's page link; omit when the site has no location pages. */
	href?: (location: Location) => string;
	/**
	 * Pins each card's Google Maps URL, either as a `location_id` → URL lookup —
	 * the usual shape, since the locations themselves come from the database and
	 * the Place links are hand-collected — or as a builder. A location the lookup
	 * has no entry for derives its map from its address, as it would with no
	 * `mapUrl` at all; `null` is how a site says "no map on this one".
	 */
	mapUrl?:
		| Record<number, string | null>
		| ((location: Location) => string | null | undefined);
};

/** The homepage/locations grid of {@link LocationCard}s. Nothing when empty. */
export function LocationsSection({
	locations,
	title = "Locations",
	href,
	mapUrl,
	itemClasses,
	...card
}: LocationsSectionProps) {
	if (!locations.length) return null;
	const slots = mergeLocationCardItemClasses(itemClasses);
	const resolveMapUrl = (location: Location) =>
		typeof mapUrl === "function"
			? mapUrl(location)
			: mapUrl?.[location.location_id];
	const wide = locations.some(
		(location) => locationMap(location, resolveMapUrl(location)).src,
	);

	return (
		<section className={slots.section}>
			{title && <h2 className={slots.title}>{title}</h2>}
			<div className={cn(locationGridClass(wide), slots.grid)}>
				{locations.map((location) => (
					<LocationCard
						key={location.location_id}
						location={location}
						href={href?.(location)}
						mapUrl={resolveMapUrl(location)}
						itemClasses={itemClasses}
						{...card}
					/>
				))}
			</div>
		</section>
	);
}
