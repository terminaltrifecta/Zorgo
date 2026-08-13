// Un-obfuscated component bundle (dist/components.*) — see tsup.config.ts.
// Consumers import from "@zorgo/next/components"; the consumer's Tailwind scans
// this bundle via @source. Add new components here.
export { CookieConsent } from "./CookieConsent";
export {
	GridMenu,
	type GridMenuItemClasses,
	GRID_MENU_DEFAULT_ITEM_CLASSES,
	mergeGridMenuItemClasses,
} from "./GridMenu";
export {
	AccordionMenu,
	type AccordionMenuItemClasses,
	ACCORDION_MENU_DEFAULT_ITEM_CLASSES,
	mergeAccordionMenuItemClasses,
} from "./AccordionMenu";
// ClientItemForm plus the sections it is built from — Breadcrumbs,
// PortionPicker, VariantSection, RuleSection, … — so a custom form can reuse
// the pieces it wants. See ./ItemForm/index.ts.
export * from "./ItemForm";
// Pre-1.2 names. ItemCustomizationClient was a wrapper that only supplied the
// post-submit navigation ClientItemForm now defaults to. Drop these once every
// site is on the new names.
export {
	ClientItemForm as ItemCustomizationForm,
	ClientItemForm as ItemCustomizationClient,
	type ClientItemFormItemClasses as ItemCustomizationFormItemClasses,
	CLIENT_ITEM_FORM_DEFAULT_ITEM_CLASSES as ITEM_CUSTOMIZATION_FORM_DEFAULT_ITEM_CLASSES,
	mergeClientItemFormItemClasses as mergeItemCustomizationFormItemClasses,
} from "./ItemForm";
export {
	FindLocation,
	type FindLocationItemClasses,
	FIND_LOCATION_DEFAULT_ITEM_CLASSES,
	mergeFindLocationItemClasses,
} from "./FindLocation";
export {
	CheckoutForm,
	type CheckoutFormItemClasses,
	CHECKOUT_FORM_DEFAULT_ITEM_CLASSES,
	mergeCheckoutFormItemClasses,
} from "./CheckoutForm";

