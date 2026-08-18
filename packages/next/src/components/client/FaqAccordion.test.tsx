import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FaqAccordion, type Faq } from "./FaqAccordion";

const FAQS: Faq[] = [
	{ question: "Do you deliver?", answer: "Yes, within five miles." },
	{ question: "Are you open Sundays?", answer: "Noon to 9pm." },
];

const html = (props: Partial<Parameters<typeof FaqAccordion>[0]> = {}) =>
	renderToStaticMarkup(<FaqAccordion faqs={FAQS} {...props} />);

describe("FaqAccordion", () => {
	it("renders nothing when the site authored no questions", () => {
		expect(renderToStaticMarkup(<FaqAccordion faqs={[]} />)).toBe("");
	});

	it("keeps collapsed answers in the markup for crawlers", () => {
		const markup = html();
		expect(markup).toContain("Yes, within five miles.");
		expect(markup).toContain("Noon to 9pm.");
		expect(markup).toContain("hidden");
	});

	it("starts every question closed", () => {
		expect(html()).not.toContain('aria-expanded="true"');
	});

	it("opens the question the site asked for", () => {
		const markup = html({ defaultOpen: 1 });
		expect(markup.split('aria-expanded="true"').length - 1).toBe(1);
		expect(markup.indexOf('aria-expanded="true"')).toBeGreaterThan(
			markup.indexOf("Do you deliver?"),
		);
	});

	it("emits no FAQPage JSON-LD", () => {
		expect(html({ title: "Questions" })).not.toContain("application/ld+json");
	});

	it("drops the heading when the section has no title", () => {
		expect(html()).not.toContain("<h2");
		expect(html({ title: "Questions" })).toContain("Questions");
	});
});
