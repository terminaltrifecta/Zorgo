import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Testimonials, type Testimonial } from "./Testimonials";

const QUOTES: Testimonial[] = [
	{
		quote: "Best gyro in the city, and it is not close.",
		name: "Marisa T.",
		detail: "Warren, MI",
		date: "2026-03-14",
		rating: 5,
	},
	{
		quote: "They catered forty people and everything was still hot.",
		name: "Dev P.",
		rating: 4,
		disclosure: "Received a free meal in exchange for this review.",
	},
];

const html = (props: Partial<Parameters<typeof Testimonials>[0]> = {}) =>
	renderToStaticMarkup(<Testimonials testimonials={QUOTES} {...props} />);

describe("Testimonials", () => {
	it("renders nothing when the site has collected none", () => {
		expect(renderToStaticMarkup(<Testimonials testimonials={[]} />)).toBe("");
	});

	it("emits no Review or AggregateRating JSON-LD", () => {
		const markup = html({ title: "What people say" });
		expect(markup).not.toContain("application/ld+json");
		expect(markup).not.toContain("AggregateRating");
	});

	it("prints every quote verbatim", () => {
		const markup = html();
		for (const { quote } of QUOTES) expect(markup).toContain(quote);
	});

	it("keeps the FTC disclosure inside the card it qualifies", () => {
		const cards = html().split("<figure");
		const incentivized = cards.find((card) => card.includes("forty people"));
		const organic = cards.find((card) => card.includes("Best gyro"));
		expect(incentivized).toContain("in exchange for this review");
		expect(organic).not.toContain("in exchange for this review");
	});

	it("always attributes a quote", () => {
		const markup = html();
		for (const { name } of QUOTES) expect(markup).toContain(name);
	});

	it("fills one star per point and labels the rating", () => {
		const markup = html();
		expect(markup).toContain('aria-label="5 out of 5 stars"');
		expect(markup).toContain('aria-label="4 out of 5 stars"');
		// 9 filled across the two cards, 1 empty.
		expect(markup.split("fill-current").length - 1).toBe(9);
	});

	it("clamps a rating the site got wrong instead of drawing it", () => {
		const markup = renderToStaticMarkup(
			<Testimonials testimonials={[{ quote: "Great.", name: "A.", rating: 9 }]} />,
		);
		expect(markup).toContain('aria-label="5 out of 5 stars"');
		expect(markup.split("fill-current").length - 1).toBe(5);
	});

	it("shows the date as month and year, machine-readable", () => {
		// Lowercased: this React renders the prop name as written (`dateTime`),
		// which HTML parses the same, but the assertion should not care.
		const markup = html().toLowerCase();
		expect(markup).toContain('datetime="2026-03-14"');
		expect(markup).toContain("march 2026");
	});

	it("drops the heading when the section has no title", () => {
		expect(html()).not.toContain("<h2");
		expect(html({ title: "What people say" })).toContain("What people say");
	});
});
