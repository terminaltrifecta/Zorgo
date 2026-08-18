import { describe, it, expect } from "vitest";
import type { Location } from "@zorgo/universal/interfaces";
import { renderToStaticMarkup } from "react-dom/server";
import { openStatus, OpenStatus } from "./OpenStatus";

// Hours are read in America/New_York; every instant below is written as UTC so
// the assertions do not depend on the machine running them.
const at = (iso: string) => new Date(iso);

const location = (over: Partial<Location> = {}): Location =>
	({
		location_id: 1,
		franchise_id: 1,
		name: "Somerset Center",
		monday_open: "11:00:00+00",
		monday_close: "23:00:00+00",
		tuesday_open: "11:00:00+00",
		tuesday_close: "23:00:00+00",
		...over,
	}) as Location;

describe("openStatus", () => {
	// Mon 2026-08-17 18:00 UTC = 14:00 in New York
	it("is open inside the day's window", () => {
		expect(openStatus(location(), at("2026-08-17T18:00:00Z"))).toEqual({
			open: true,
			label: "Open until 11pm",
		});
	});

	it("names the same day's opening when it is still to come", () => {
		// Mon 09:00 New York — three hours before open
		expect(openStatus(location(), at("2026-08-17T13:00:00Z")).label).toBe(
			"Closed · opens 11am",
		);
	});

	it("names tomorrow once today's window has passed", () => {
		// Mon 23:30 New York — Monday is over, Tuesday opens at 11am
		expect(openStatus(location(), at("2026-08-18T03:30:00Z")).label).toBe(
			"Closed · opens 11am tomorrow",
		);
	});

	it("names the weekday when the next opening is further out", () => {
		// Sunday, with hours only on Tuesday
		const tuesdayOnly = location({
			monday_open: undefined,
			monday_close: undefined,
		});
		expect(openStatus(tuesdayOnly, at("2026-08-16T18:00:00Z")).label).toBe(
			"Closed · opens 11am Tuesday",
		);
	});

	it("treats a close before the open as an overnight window", () => {
		// Mon 11am–2am, checked at Tue 01:00 New York — still Monday night
		const overnight = location({ monday_close: "02:00:00+00" });
		expect(openStatus(overnight, at("2026-08-18T05:00:00Z"))).toEqual({
			open: true,
			label: "Open until 2am",
		});
	});

	it("keeps minutes when the close is not on the hour", () => {
		const half = location({ monday_close: "23:30:00+00" });
		expect(openStatus(half, at("2026-08-17T18:00:00Z")).label).toBe(
			"Open until 11:30pm",
		);
	});

	it("reports force_close without promising a next opening", () => {
		expect(openStatus(location({ force_close: true }), at("2026-08-17T18:00:00Z"))).toEqual(
			{ open: false, label: "Closed" },
		);
	});

	it("says Closed when the location has no hours at all", () => {
		const noHours = {
			location_id: 1,
			franchise_id: 1,
			name: "Coming soon",
		} as Location;
		expect(openStatus(noHours, at("2026-08-17T18:00:00Z"))).toEqual({
			open: false,
			label: "Closed",
		});
	});
});

describe("OpenStatus", () => {
	it("renders nothing without a location", () => {
		expect(renderToStaticMarkup(<OpenStatus location={null} />)).toBe("");
	});

	// A static render has no clock the visitor can trust — the page may be served
	// hours after it was built — so the pill waits for the browser rather than
	// baking in a claim that goes stale.
	it("renders nothing until the visitor's clock is known", () => {
		expect(renderToStaticMarkup(<OpenStatus location={location()} />)).toBe("");
	});

	it("marks the dot open only while the location is serving", () => {
		const markup = (iso: string) =>
			renderToStaticMarkup(<OpenStatus location={location()} now={at(iso)} />);

		expect(markup("2026-08-17T18:00:00Z")).toContain("bg-green-500");
		expect(markup("2026-08-17T13:00:00Z")).toContain("bg-foreground/30");
	});
});
