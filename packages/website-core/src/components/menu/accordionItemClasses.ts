/** HeroUI accordion item slots (`itemClasses` on `<Accordion />`). Optional styling for branded menus. */
export type MenuAccordionItemClasses = Partial<{
	base: string;
	trigger: string;
	title: string;
	content: string;
	heading: string;
	indicator: string;
	titleWrapper: string;
	subtitle: string;
	startContent: string;
}>;

/**
 * Minimal slot classes so HeroUI accordion does not impose shadows, dividers, or
 * heavy chrome. Pass `accordionItemClasses` from your app to override any slot;
 * values you omit keep this neutral baseline.
 */
export const MENU_ACCORDION_NEUTRAL_ITEM_CLASSES: MenuAccordionItemClasses = {
	base: "mb-1 border-0 bg-transparent p-0 shadow-none",
	heading: "p-0",
	trigger:
		"min-h-0 w-full border-0 bg-transparent px-0 py-2 text-left hover:bg-transparent data-[hover=true]:bg-transparent",
	titleWrapper: "min-w-0 flex-1 text-left",
	title: "text-left text-base font-medium text-inherit",
	subtitle: "text-left text-inherit",
	indicator: "shrink-0 text-inherit opacity-70",
	startContent: "shrink-0",
	content: "border-0 bg-transparent px-0 py-1 shadow-none",
};

/** Merges {@link MENU_ACCORDION_NEUTRAL_ITEM_CLASSES} with site `overrides` (site wins per slot). */
export function mergeMenuAccordionItemClasses(
	overrides?: MenuAccordionItemClasses,
): MenuAccordionItemClasses {
	const merged: MenuAccordionItemClasses = {
		...MENU_ACCORDION_NEUTRAL_ITEM_CLASSES,
	};
	if (!overrides) {
		return merged;
	}
	(
		Object.entries(overrides) as [
			keyof MenuAccordionItemClasses,
			string | undefined,
		][]
	).forEach(([key, value]) => {
		if (value !== undefined && value !== "") {
			merged[key] = value;
		}
	});
	return merged;
}
