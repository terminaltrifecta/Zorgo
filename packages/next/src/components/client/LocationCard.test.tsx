import { describe, it, expect } from "vitest";
import type { Location } from "@zorgo/universal/interfaces";
import { renderToStaticMarkup } from "react-dom/server";
import { LocationCard, LocationsSection } from "./LocationCard";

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

describe("LocationCard", () => {
	it("points the address row at the coordinates when they are set", () => {
		const markup = html(
			<LocationCard location={location({ lat: 42.1, lng: -84.2 })} now={now} />,
		);
		expect(markup).toContain("query=42.1%2C-84.2");
	});

	it("falls back to the address, encoded", () => {
		const markup = html(<LocationCard location={location()} now={now} />);
		expect(markup).toContain("query=123%20Main%20St%2C%20Somerset%2C%20MI");
	});

	it("drops the row stack when there is nothing to link to", () => {
		const markup = html(
			<LocationCard location={location({ address: undefined })} now={now} />,
		);
		expect(markup).not.toContain("google.com/maps");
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
});
