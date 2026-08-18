import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Gallery, type GalleryImage } from "./Gallery";

const IMAGES: GalleryImage[] = [
	{ src: "/images/wood-pie.png", alt: "A pie leaving the oven" },
	{ src: "/images/mushroom-pie.png", alt: "Mushroom pie, close up" },
];

const html = (props: Partial<Parameters<typeof Gallery>[0]> = {}) =>
	renderToStaticMarkup(<Gallery images={IMAGES} {...props} />);

describe("Gallery", () => {
	it("renders nothing when the site has no photos", () => {
		expect(renderToStaticMarkup(<Gallery images={[]} />)).toBe("");
	});

	it("renders one figure per photo, alt text and all", () => {
		const markup = html();
		expect(markup.split("<figure").length - 1).toBe(2);
		expect(markup).toContain('alt="A pie leaving the oven"');
		expect(markup).toContain('alt="Mushroom pie, close up"');
	});

	it("grows the row so a short gallery fills its width", () => {
		expect(html()).toContain("grow");
	});

	it("drops the heading when the section has no title", () => {
		expect(html()).not.toContain("<h2");
		expect(html({ title: "Inside the hangar" })).toContain("Inside the hangar");
	});
});
