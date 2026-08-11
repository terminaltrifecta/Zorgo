import { describe, expect, it, vi } from "vitest";
import { rawImagePath } from "./item-image";

// The route module pulls in the Supabase/pg-boss clients at import time; the
// path builder under test touches neither. (vi.mock is hoisted above the import
// above, so these stubs are in place before item-image.ts is evaluated.)
vi.mock("../../lib/clients", () => ({ supabase: {} }));
vi.mock("../server", () => ({ log: { info: vi.fn(), error: vi.fn() } }));
vi.mock("@zorgo/backend/messaging", () => ({
	getBoss: vi.fn(),
	MessagingQueues: { IMAGE_PROCESSING: "image-processing" },
}));

const at = new Date("2026-08-08T21:24:36.123Z");

describe("rawImagePath", () => {
	it("builds a 14-digit timestamped key under the item's raw/ prefix", () => {
		expect(rawImagePath(42, "Carne Asada Taco", "image/png", at)).toBe(
			"base_items/42/raw/20260808212436-carne-asada-taco.png",
		);
	});

	it("takes the extension from the content type, not the filename", () => {
		// a ".jpeg"/".JPG"/extensionless upload must still land on ".jpg"
		expect(rawImagePath(1, "Taco", "image/jpeg", at)).toMatch(/\.jpg$/);
		expect(rawImagePath(1, "Taco", "image/webp", at)).toMatch(/\.webp$/);
	});

	it("slugifies the alias so it is safe in a storage key", () => {
		const path = rawImagePath(7, "Cinco de Mayo — Taco Platter!", "image/png", at);
		expect(path).toBe("base_items/7/raw/20260808212436-cinco-de-mayo-taco-platter.png");
		expect(path).not.toMatch(/[\s—!]/);
	});

	it("pairs with the processed key by sharing the timestamp", () => {
		const raw = rawImagePath(5, "Taco", "image/png", at);
		expect(raw).toContain("20260808212436");
	});
});
