import { describe, it, expect } from "vitest";
import type { Location } from "@zorgo/universal/interfaces";
import type { Menu } from "@zorgo/universal/utils/menuUtils";
import { buildLocationJsonLd, buildRestaurantJsonLd, openingHoursSpecification } from "./seo";

const emptyMenu = { categories: [], items: [] } as unknown as Menu;
const info = { name: "Maverick Pizza", url: "https://maverickpizza.com" };

function loc(overrides: Partial<Location> = {}): Location {
	return {
		location_id: 1,
		franchise_id: 1,
		name: "Pizza Hangar",
		address: "100 Runway Rd, Tampa, FL 33601",
		phone: "(813) 555-0100",
		lat: 27.95,
		lng: -82.46,
		monday_open: "11:00:00+00",
		monday_close: "23:00:00+00",
		tuesday_open: "11:00:00+00",
		tuesday_close: "23:00:00+00",
		friday_open: "11:00:00+00",
		friday_close: "02:00:00+00",
		...overrides,
	};
}

describe("openingHoursSpecification", () => {
	it("groups days that share a window and drops the storage offset", () => {
		const spec = openingHoursSpecification(loc());
		expect(spec).toEqual([
			{
				"@type": "OpeningHoursSpecification",
				dayOfWeek: ["https://schema.org/Monday", "https://schema.org/Tuesday"],
				opens: "11:00",
				closes: "23:00",
			},
			{
				"@type": "OpeningHoursSpecification",
				dayOfWeek: ["https://schema.org/Friday"],
				opens: "11:00",
				closes: "02:00",
			},
		]);
	});

	it("omits a day missing either half of its window", () => {
		const spec = openingHoursSpecification(
			loc({ tuesday_close: undefined, friday_open: undefined }),
		);
		expect(spec.flatMap((s) => s.dayOfWeek)).toEqual(["https://schema.org/Monday"]);
	});

	it("is empty when no hours are set at all", () => {
		const bare = { location_id: 1, franchise_id: 1, name: "New" } as Location;
		expect(openingHoursSpecification(bare)).toEqual([]);
	});
});

describe("buildRestaurantJsonLd locations", () => {
	it("inlines a single location's facts onto the Restaurant node", () => {
		const node = buildRestaurantJsonLd(emptyMenu, { ...info, locations: [loc()] });
		expect(node.address).toBe("100 Runway Rd, Tampa, FL 33601");
		expect(node.telephone).toBe("(813) 555-0100");
		expect(node.geo).toEqual({
			"@type": "GeoCoordinates",
			latitude: 27.95,
			longitude: -82.46,
		});
		expect(node.openingHoursSpecification).toHaveLength(2);
		expect(node.subOrganization).toBeUndefined();
	});

	it("references branches instead of inlining when there are several", () => {
		const node = buildRestaurantJsonLd(emptyMenu, {
			...info,
			locations: [loc(), loc({ location_id: 2, name: "Downtown" })],
		});
		expect(node["@id"]).toBe("https://maverickpizza.com#restaurant");
		expect(node.subOrganization).toEqual([
			{
				"@type": "Restaurant",
				"@id": "https://maverickpizza.com#location-1",
				name: "Pizza Hangar",
			},
			{
				"@type": "Restaurant",
				"@id": "https://maverickpizza.com#location-2",
				name: "Downtown",
			},
		]);
		// branch facts belong on the location pages, not duplicated on the parent
		expect(node.address).toBeUndefined();
		expect(node.openingHoursSpecification).toBeUndefined();
	});

	it("omits the location fields entirely when prebuild returned none", () => {
		const node = buildRestaurantJsonLd(emptyMenu, { ...info, locations: [] });
		expect(node.address).toBeUndefined();
		expect(node["@id"]).toBeUndefined();
		expect(node.hasMenu).toBeDefined();
	});

	it("drops geo when only one coordinate is backfilled", () => {
		const node = buildRestaurantJsonLd(emptyMenu, {
			...info,
			locations: [loc({ lng: null })],
		});
		expect(node.geo).toBeUndefined();
	});
});

describe("buildLocationJsonLd", () => {
	it("links the branch back to the parent and carries the full facts", () => {
		const node = buildLocationJsonLd(loc({ location_id: 2 }), info);
		expect(node["@id"]).toBe("https://maverickpizza.com#location-2");
		expect(node.parentOrganization).toEqual({ "@id": "https://maverickpizza.com#restaurant" });
		expect(node.name).toBe("Maverick Pizza — Pizza Hangar");
		expect(node.openingHoursSpecification).toHaveLength(2);
	});
});
