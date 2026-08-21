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
	header: string;
	name: string;
	status: string;
	rows: string;
	row: string;
	rowIcon: string;
	rowText: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeLocationCardItemClasses}.
 */
export const LOCATION_CARD_DEFAULT_ITEM_CLASSES: Required<LocationCardItemClasses> =
	{
		section: "flex flex-col gap-8",
		title: "text-4xl font-bold uppercase tracking-tight",
		// ponytail: auto-fit + capped track width so one or two cards stay
		// centered and readable on desktop instead of stretching or hugging a
		// corner. Named columns if a site ever needs a fixed layout.
		grid: "grid justify-center gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),22rem))]",
		card: "flex flex-col overflow-hidden rounded-lg border border-foreground/15 bg-background-elevated",
		header: "flex flex-col gap-2 p-6",
		name: "text-2xl font-bold leading-tight",
		status: "text-sm",
		rows: "flex flex-col divide-y divide-foreground/10 border-t border-foreground/10",
		row: "flex items-center gap-3 px-6 py-4 text-left no-underline hover:bg-foreground/5 transition-colors duration-300",
		rowIcon: "size-5 shrink-0 opacity-60",
		rowText: "whitespace-pre-line",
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
		header: cn(d.header, overrides?.header),
		name: cn(d.name, overrides?.name),
		status: cn(d.status, overrides?.status),
		rows: cn(d.rows, overrides?.rows),
		row: cn(d.row, overrides?.row),
		rowIcon: cn(d.rowIcon, overrides?.rowIcon),
		rowText: cn(d.rowText, overrides?.rowText),
	};
}

/** Coordinates win over the staff-typed address string when both are set. */
function directionsHref(location: Location): string | undefined {
	const query =
		location.lat != null && location.lng != null
			? `${location.lat},${location.lng}`
			: location.address;
	if (!query) return undefined;
	return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export type LocationCardProps = {
	location: Location | null | undefined;
	/** That location's own page, when the site has one. */
	href?: string;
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
 * rows — address opens directions, phone dials, and the last row leads to that
 * location's page. Every field is optional in the data, so each row drops out
 * on its own rather than leaving an empty line behind.
 */
export function LocationCard({
	location,
	href,
	now,
	info,
	itemClasses,
}: LocationCardProps) {
	if (!location) return null;

	const slots = mergeLocationCardItemClasses(itemClasses);
	const directions = directionsHref(location);

	return (
		<article className={slots.card}>
			{info && (
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{
						__html: JSON.stringify(buildLocationJsonLd(location, info)),
					}}
				/>
			)}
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
							href={directions}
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
		</article>
	);
}

export type LocationsSectionProps = Omit<
	LocationCardProps,
	"location" | "href"
> & {
	locations: Location[];
	title?: string;
	/** Builds each card's page link; omit when the site has no location pages. */
	href?: (location: Location) => string;
};

/** The homepage/locations grid of {@link LocationCard}s. Nothing when empty. */
export function LocationsSection({
	locations,
	title = "Locations",
	href,
	itemClasses,
	...card
}: LocationsSectionProps) {
	if (!locations.length) return null;
	const slots = mergeLocationCardItemClasses(itemClasses);

	return (
		<section className={slots.section}>
			<h2 className={slots.title}>{title}</h2>
			<div className={slots.grid}>
				{locations.map((location) => (
					<LocationCard
						key={location.location_id}
						location={location}
						href={href?.(location)}
						itemClasses={itemClasses}
						{...card}
					/>
				))}
			</div>
		</section>
	);
}
