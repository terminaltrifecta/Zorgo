import { describe, it, expect } from "vitest";
import type { Location } from "@zorgo/universal/interfaces";
import { renderToStaticMarkup } from "react-dom/server";
import {
	LocationCard,
	LocationsSection,
	locationGridClass,
	locationMap,
} from "./LocationCard";

const now = new Date("2026-08-17T18:00:00Z"); // Mon 14:00 New York

const location = (over: Partial<Location> = {}): Location =>
	({
		location_id: 1,
		franchise_id: 1,
		name: "Somerset Center",
		address: "123 Main St, Somerset, MI",
		monday_open: "11:00:00+00",
		monday_close: "23:00:00+00",
		...over,
	}) as Location;

const html = (element: React.ReactElement) => renderToStaticMarkup(element);

describe("locationMap", () => {
	it("derives both the pane and the link from the coordinates when they are set", () => {
		const map = locationMap(location({ lat: 42.1, lng: -84.2 }));
		expect(map.src).toContain("q=42.1%2C-84.2");
		expect(map.src).toContain("output=embed");
		expect(map.href).toContain("query=42.1%2C-84.2");
	});

	it("falls back to the address, encoded", () => {
		expect(locationMap(location()).href).toContain(
			"query=123%20Main%20St%2C%20Somerset%2C%20MI",
		);
	});

	it("sends the click to a supplied share link, and embeds that same place", () => {
		const map = locationMap(location(), "https://www.google.com/maps/place/Zestia");
		expect(map.href).toBe("https://www.google.com/maps/place/Zestia");
		expect(map.src).toBe(
			"https://www.google.com/maps/place/Zestia?output=embed",
		);
	});

	it("keeps an existing query string when adding output=embed", () => {
		expect(locationMap(location(), "https://maps.google.com/?q=x").src).toBe(
			"https://maps.google.com/?q=x&output=embed",
		);
	});

	it("embeds a /maps/embed URL as-is and never links a click at it", () => {
		const embed = "https://www.google.com/maps/embed?pb=!1m18";
		const map = locationMap(location(), embed);
		expect(map.src).toBe(embed);
		expect(map.href).toContain("/maps/search/");
	});

	it("drops the pane on null, but still knows where the address points", () => {
		const map = locationMap(location(), null);
		expect(map.src).toBeUndefined();
		expect(map.href).toContain("query=");
	});

	it("has nothing to show for a location with no address and no coordinates", () => {
		const map = locationMap(location({ address: undefined }));
		expect(map.src).toBeUndefined();
		expect(map.href).toBeUndefined();
	});
});

describe("locationGridClass", () => {
	it("gives a map-carrying card the whole row and lets plain cards share one", () => {
		expect(locationGridClass(true)).toBe("grid-cols-1");
		expect(locationGridClass(false)).toContain("auto-fit");
	});
});

describe("LocationCard", () => {
	it("renders the map beside the details, and goes side-by-side on desktop", () => {
		const markup = html(<LocationCard location={location()} now={now} />);
		expect(markup).toContain("<iframe");
		expect(markup).toContain("output=embed");
		expect(markup).toContain('loading="lazy"');
		expect(markup).toContain("md:flex-row");
	});

	it("stays a narrow card when the site says this one has no map", () => {
		const markup = html(
			<LocationCard location={location()} mapUrl={null} now={now} />,
		);
		expect(markup).not.toContain("<iframe");
		expect(markup).not.toContain("md:flex-row");
	});

	it("drops the row stack when there is nothing to link to", () => {
		const markup = html(
			<LocationCard location={location({ address: undefined })} now={now} />,
		);
		expect(markup).not.toContain("google.com/maps");
		expect(markup).not.toContain("<iframe");
		expect(markup).not.toContain("tel:");
		expect(markup).not.toContain("Store details");
	});

	it("dials the phone from its own row, and omits the row when unset", () => {
		expect(html(<LocationCard location={location()} now={now} />)).not.toContain(
			"tel:",
		);
		expect(
			html(<LocationCard location={location({ phone: "555-0100" })} now={now} />),
		).toContain('href="tel:555-0100"');
	});

	it("renders the open status against the pinned instant", () => {
		expect(html(<LocationCard location={location()} now={now} />)).toContain(
			"Open until 11pm",
		);
	});

	it("emits the branch JSON-LD only when franchise info is supplied", () => {
		const plain = html(<LocationCard location={location()} now={now} />);
		expect(plain).not.toContain("application/ld+json");

		const withInfo = html(
			<LocationCard
				location={location()}
				now={now}
				info={{ name: "Maverick Pizza", url: "https://maverick.pizza" }}
			/>,
		);
		expect(withInfo).toContain("application/ld+json");
		expect(withInfo).toContain("https://maverick.pizza#location-1");
	});

	it("renders nothing without a location", () => {
		expect(LocationCard({ location: null })).toBeNull();
	});
});

describe("LocationsSection", () => {
	it("renders nothing when the franchise has no locations", () => {
		expect(LocationsSection({ locations: [] })).toBeNull();
	});

	it("builds each card's page link from the supplied builder", () => {
		const markup = html(
			<LocationsSection
				locations={[location(), location({ location_id: 2, name: "Hangar Two" })]}
				now={now}
				href={(l) => `/locations/${l.location_id}`}
			/>,
		);
		expect(markup).toContain('href="/locations/1"');
		expect(markup).toContain('href="/locations/2"');
		expect(markup).toContain("Hangar Two");
	});

	it("leaves no empty heading behind when a page titles the list itself", () => {
		const markup = html(
			<LocationsSection locations={[location()]} title="" now={now} />,
		);
		expect(markup).not.toContain("<h2");
	});

	it("stacks the cards one per row once any of them carries a map", () => {
		const markup = html(
			<LocationsSection locations={[location()]} now={now} />,
		);
		expect(markup).toContain("grid-cols-1");
	});

	it("keeps the auto-fit track when the site opts every map out", () => {
		const markup = html(
			<LocationsSection locations={[location()]} now={now} mapUrl={() => null} />,
		);
		expect(markup).toContain("auto-fit");
		expect(markup).not.toContain("<iframe");
	});

	it("passes each location its own map URL", () => {
		const markup = html(
			<LocationsSection
				locations={[location(), location({ location_id: 2 })]}
				now={now}
				mapUrl={(l) => `https://www.google.com/maps/place/L${l.location_id}`}
			/>,
		);
		expect(markup).toContain("place/L1?output=embed");
		expect(markup).toContain("place/L2?output=embed");
	});

	it("pins a map by location id and derives the rest", () => {
		const markup = html(
			<LocationsSection
				locations={[location(), location({ location_id: 2 })]}
				now={now}
				mapUrl={{ 1: "https://www.google.com/maps/place/Zestia" }}
			/>,
		);
		expect(markup).toContain("place/Zestia?output=embed");
		// No entry for 2, so it falls back to the derived address embed rather
		// than losing its map.
		expect(markup).toContain("maps?q=");
	});

	it("drops the map for the one id the lookup nulls out", () => {
		const markup = html(
			<LocationsSection locations={[location()]} now={now} mapUrl={{ 1: null }} />,
		);
		expect(markup).not.toContain("<iframe");
		expect(markup).toContain("auto-fit");
	});
});
