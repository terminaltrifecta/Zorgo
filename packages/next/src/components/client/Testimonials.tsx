import { Star } from "lucide-react";
import { cn } from "./ItemForm/classes";

/**
 * One first-party testimonial: something a customer said to the restaurant,
 * published with their permission.
 *
 * First-party is the whole design. Reprinting reviews off Google or Yelp is two
 * problems the component cannot solve for a site — the review text is the
 * reviewer's own copyrighted writing, and the platforms' terms restrict
 * republishing it — so there is no `source: "google"` field here to invite it.
 * A site that wants platform reviews on the page embeds that platform's own
 * widget, which carries its licence with it.
 *
 * `name` is required rather than optional on purpose. An unattributed quote is
 * the exact shape of a testimonial nobody can check, and the FTC's Rule on the
 * Use of Consumer Reviews and Testimonials (16 CFR 465, in force since October
 * 21 2024) puts civil penalties behind fabricated ones. A first name and a city
 * is plenty; what matters is that a real person said it and the restaurant can
 * show they did.
 */
export type Testimonial = {
	/** Verbatim. Trim it and you are editing what someone said into something they did not. */
	quote: string;
	/** Attribution, as the customer agreed to it being published — "Marisa T." is fine. */
	name: string;
	/** Optional colour under the name: a city, "catering customer", "regular since 2019". */
	detail?: string;
	/** `YYYY-MM-DD`. Rendered as month + year, and machine-readable in `datetime`. */
	date?: string;
	/** 1–5. Omit it rather than inventing one. */
	rating?: number;
	/**
	 * Required by the FTC whenever the reviewer got anything of value for the
	 * review — a discount, a free meal, a gift card, entry into a drawing — and
	 * whenever they are staff, family or an owner. Rendered with the quote, not
	 * in a page footer: the disclosure has to be where the claim is.
	 * e.g. "Received a free meal in exchange for this review."
	 */
	disclosure?: string;
};

/** Per-slot Tailwind classes for the testimonials block. */
export type TestimonialsItemClasses = Partial<{
	section: string;
	title: string;
	list: string;
	card: string;
	stars: string;
	star: string;
	starEmpty: string;
	quote: string;
	attribution: string;
	name: string;
	detail: string;
	disclosure: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeTestimonialsItemClasses}.
 *
 * No line clamp on `quote`, deliberately: a card that cuts a testimonial off
 * mid-sentence is publishing an edit of it. Long quotes make a taller card,
 * which is the correct outcome.
 */
export const TESTIMONIALS_DEFAULT_ITEM_CLASSES: Required<TestimonialsItemClasses> = {
	section: "flex flex-col gap-8",
	title: "text-4xl font-bold uppercase tracking-tight",
	// basis-72 + grow: two quotes fill the row rather than leaving a hole where
	// a third would have gone. Same reasoning as Gallery.
	list: "flex flex-wrap gap-4",
	card: "flex grow basis-72 flex-col gap-4 rounded-2xl bg-background-recessed p-6",
	stars: "flex gap-0.5 text-primary",
	star: "size-4 fill-current",
	starEmpty: "size-4 opacity-25",
	quote: "text-lg leading-relaxed",
	attribution: "mt-auto flex flex-col gap-0.5 text-sm",
	name: "font-semibold",
	detail: "opacity-60",
	disclosure: "text-xs opacity-60",
};

export function mergeTestimonialsItemClasses(overrides?: TestimonialsItemClasses) {
	const d = TESTIMONIALS_DEFAULT_ITEM_CLASSES;
	return {
		section: cn(d.section, overrides?.section),
		title: cn(d.title, overrides?.title),
		list: cn(d.list, overrides?.list),
		card: cn(d.card, overrides?.card),
		stars: cn(d.stars, overrides?.stars),
		star: cn(d.star, overrides?.star),
		starEmpty: cn(d.starEmpty, overrides?.starEmpty),
		quote: cn(d.quote, overrides?.quote),
		attribution: cn(d.attribution, overrides?.attribution),
		name: cn(d.name, overrides?.name),
		detail: cn(d.detail, overrides?.detail),
		disclosure: cn(d.disclosure, overrides?.disclosure),
	};
}

export type TestimonialsProps = {
	testimonials: Testimonial[];
	title?: string;
	itemClasses?: TestimonialsItemClasses;
};

// Fixed locale and UTC so the server and the browser format the same string —
// the machine's locale would be a hydration mismatch. Month and year only:
// day-level precision on a testimonial is noise, and it keeps the block from
// reading as a feed that has to be topped up.
const MONTH_YEAR = new Intl.DateTimeFormat("en-US", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});

function monthYear(date: string): string {
	const parsed = new Date(`${date}T00:00:00Z`);
	return Number.isNaN(parsed.getTime()) ? date : MONTH_YEAR.format(parsed);
}

function Stars({ rating, slots }: { rating: number; slots: { stars: string; star: string; starEmpty: string } }) {
	const filled = Math.max(0, Math.min(5, Math.round(rating)));
	return (
		<span className={slots.stars} role="img" aria-label={`${filled} out of 5 stars`}>
			{[0, 1, 2, 3, 4].map((index) => (
				<Star key={index} aria-hidden className={index < filled ? slots.star : slots.starEmpty} />
			))}
		</span>
	);
}

/**
 * What customers said, in their own words, attributed.
 *
 * Deliberately emits no `Review` or `AggregateRating` JSON-LD. Since 2019
 * Google ignores reviews a business collects about itself on its own site —
 * they are ineligible for review rich results either way — so the markup buys
 * no stars in search and only adds a structured-data policy surface to get
 * wrong. The stars here are for the reader.
 */
export function Testimonials({ testimonials, title, itemClasses }: TestimonialsProps) {
	if (testimonials.length === 0) return null;

	const slots = mergeTestimonialsItemClasses(itemClasses);

	return (
		<section className={slots.section}>
			{title && <h2 className={slots.title}>{title}</h2>}
			<div className={slots.list}>
				{testimonials.map((testimonial) => (
					<figure key={testimonial.quote} className={slots.card}>
						{testimonial.rating !== undefined && (
							<Stars rating={testimonial.rating} slots={slots} />
						)}
						<blockquote className={slots.quote}>&ldquo;{testimonial.quote}&rdquo;</blockquote>
						<figcaption className={slots.attribution}>
							<span className={slots.name}>{testimonial.name}</span>
							{testimonial.detail && <span className={slots.detail}>{testimonial.detail}</span>}
							{testimonial.date && (
								<time dateTime={testimonial.date} className={slots.detail}>
									{monthYear(testimonial.date)}
								</time>
							)}
							{/* Inside the figcaption, so it travels with the quote it
							    qualifies however the cards reflow. */}
							{testimonial.disclosure && (
								<span className={slots.disclosure}>{testimonial.disclosure}</span>
							)}
						</figcaption>
					</figure>
				))}
			</div>
		</section>
	);
}
