"use client";

import { AccordionSection } from "./Accordion";
import { cn } from "./ItemForm/classes";

/** One site-authored question and its answer. */
export type Faq = { question: string; answer: string };

/** Per-slot Tailwind classes for the FAQ accordion. */
export type FaqAccordionItemClasses = Partial<{
	section: string;
	title: string;
	list: string;
	item: string;
	trigger: string;
	question: string;
	indicator: string;
	answer: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeFaqAccordionItemClasses}.
 */
export const FAQ_ACCORDION_DEFAULT_ITEM_CLASSES: Required<FaqAccordionItemClasses> =
	{
		section: "flex flex-col gap-8",
		title: "text-4xl font-bold uppercase tracking-tight",
		list: "flex flex-col divide-y divide-foreground/10 border-y border-foreground/10",
		item: "flex flex-col",
		trigger: "flex w-full items-center justify-between gap-4 py-6 text-left",
		question: "text-xl font-semibold",
		indicator: "size-5 shrink-0 opacity-60",
		answer: "pb-6 pr-9 leading-relaxed opacity-75 whitespace-pre-line",
	};

export function mergeFaqAccordionItemClasses(
	overrides?: FaqAccordionItemClasses,
) {
	const d = FAQ_ACCORDION_DEFAULT_ITEM_CLASSES;
	return {
		section: cn(d.section, overrides?.section),
		title: cn(d.title, overrides?.title),
		list: cn(d.list, overrides?.list),
		item: cn(d.item, overrides?.item),
		trigger: cn(d.trigger, overrides?.trigger),
		question: cn(d.question, overrides?.question),
		indicator: cn(d.indicator, overrides?.indicator),
		answer: cn(d.answer, overrides?.answer),
	};
}

export type FaqAccordionProps = {
	faqs: Faq[];
	title?: string;
	/** Index of the one question open on arrival — none by default. */
	defaultOpen?: number;
	itemClasses?: FaqAccordionItemClasses;
};

/**
 * Site-authored Q&A. Answers stay in the markup while collapsed, which is the
 * whole point of the block — AI answer engines quote them. Deliberately emits
 * no `FAQPage` JSON-LD: Google removed FAQ rich results from Search in May
 * 2026, so the markup would buy nothing.
 */
export function FaqAccordion({
	faqs,
	title,
	defaultOpen,
	itemClasses,
}: FaqAccordionProps) {
	if (faqs.length === 0) return null;

	const slots = mergeFaqAccordionItemClasses(itemClasses);

	return (
		<section className={slots.section}>
			{title && <h2 className={slots.title}>{title}</h2>}
			<div className={slots.list}>
				{faqs.map((faq, index) => (
					<AccordionSection
						key={faq.question}
						defaultOpen={index === defaultOpen}
						title={<h3 className={slots.question}>{faq.question}</h3>}
						slots={{
							container: slots.item,
							trigger: slots.trigger,
							indicator: slots.indicator,
						}}
					>
						<p className={slots.answer}>{faq.answer}</p>
					</AccordionSection>
				))}
			</div>
		</section>
	);
}
