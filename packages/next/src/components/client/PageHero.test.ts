import { describe, it, expect } from "vitest";
import { heroHeightClass, heroTitleTypeClass } from "./PageHero";

describe("heroHeightClass", () => {
	it("gives each size a distinct height step from the default scale", () => {
		const sm = heroHeightClass("sm");
		const md = heroHeightClass("md");
		const lg = heroHeightClass("lg");
		expect(new Set([sm, md, lg]).size).toBe(3);
	});

	it("never emits an arbitrary bracket value", () => {
		for (const size of ["sm", "md", "lg"] as const) {
			expect(heroHeightClass(size)).not.toMatch(/\[.+\]/);
		}
	});

	it("defaults to the md step for an unrecognized size", () => {
		// @ts-expect-error exercising the runtime fallback for a bad size value
		expect(heroHeightClass("xl")).toBe(heroHeightClass("md"));
	});
});

describe("heroTitleTypeClass", () => {
	it("gives every size a mobile and a desktop step, not one clamped value", () => {
		for (const size of ["sm", "md", "lg"] as const) {
			const cls = heroTitleTypeClass(size);
			expect(cls).toMatch(/text-\w+/); // mobile step
			expect(cls).toMatch(/sm:text-\w+/); // desktop step
			expect(cls).not.toContain("clamp(");
		}
	});

	it("steps up the type scale as the hero grows", () => {
		expect(heroTitleTypeClass("sm")).toBe("text-3xl sm:text-4xl font-extrabold");
		expect(heroTitleTypeClass("md")).toBe("text-4xl sm:text-6xl font-extrabold");
		expect(heroTitleTypeClass("lg")).toBe("text-5xl sm:text-7xl font-extrabold");
	});
});
