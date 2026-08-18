"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "./ItemForm/classes";

/**
 * Class slots an accordion section needs. Each consumer maps its own slot
 * names onto these — see {@link AccordionMenu} and {@link FaqAccordion}.
 */
export type AccordionSectionSlots = Partial<{
	container: string;
	trigger: string;
	indicator: string;
	body: string;
}>;

/**
 * One expandable section: a trigger with a chevron over a body. The body stays
 * in the markup while collapsed — `hidden`, not unmounted — so its content is
 * still there for crawlers.
 *
 * `title` is a node rather than a string so the caller supplies its own
 * heading level.
 */
export function AccordionSection({
	title,
	slots,
	defaultOpen = false,
	id,
	children,
}: {
	title: ReactNode;
	slots: AccordionSectionSlots;
	defaultOpen?: boolean;
	/** Anchor target, so a link can address this section. */
	id?: string;
	children: ReactNode;
}) {
	const [isExpanded, setIsExpanded] = useState(defaultOpen);

	// A link to #<id> should land on an open section, not a closed header.
	useEffect(() => {
		if (!id) return;
		const open = () => {
			if (window.location.hash.slice(1) === id) setIsExpanded(true);
		};
		open();
		window.addEventListener("hashchange", open);
		return () => window.removeEventListener("hashchange", open);
	}, [id]);

	const Indicator = isExpanded ? ChevronUp : ChevronDown;

	return (
		<div id={id} className={slots.container}>
			<button
				type="button"
				aria-expanded={isExpanded}
				onClick={() => setIsExpanded(!isExpanded)}
				className={slots.trigger}
			>
				{title}
				<Indicator className={slots.indicator} aria-hidden />
			</button>
			<div className={cn(isExpanded ? "flex" : "hidden", slots.body)}>
				{children}
			</div>
		</div>
	);
}
