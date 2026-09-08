// Un-obfuscated component bundle (dist/components.*) — see tsup.config.ts.
// Consumers import from "@zorgo/next/components"; the consumer's Tailwind scans
// this bundle via @source. Add new components here.
export { CookieConsent } from "./CookieConsent";
export {
	ItemCard,
	type ItemCardItemClasses,
	type ItemCardProps,
	ITEM_CARD_DEFAULT_ITEM_CLASSES,
	mergeItemCardItemClasses,
} from "./ItemCard";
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
	OpenStatus,
	openStatus,
	type OpenStatusItemClasses,
	type OpenStatusProps,
	OPEN_STATUS_DEFAULT_ITEM_CLASSES,
	mergeOpenStatusItemClasses,
} from "./OpenStatus";
export {
	LocationCard,
	LocationsSection,
	type LocationCardItemClasses,
	type LocationCardProps,
	type LocationsSectionProps,
	LOCATION_CARD_DEFAULT_ITEM_CLASSES,
	mergeLocationCardItemClasses,
	locationMap,
	locationGridClass,
} from "./LocationCard";
export {
	FindLocation,
	type FindLocationItemClasses,
	FIND_LOCATION_DEFAULT_ITEM_CLASSES,
	mergeFindLocationItemClasses,
} from "./FindLocation";
// CheckoutForm plus the pieces it is built from — OrderLine, OrderTotals,
// PromoCode, ContactFields, … — so a custom checkout can reuse the pieces it
// wants. See ./CheckoutForm/index.ts.
export * from "./CheckoutForm";

export {
	StickyButton,
	isStickyRoute,
	type StickyButtonItemClasses,
	type StickyButtonProps,
	STICKY_BUTTON_DEFAULT_BAR_CLASS,
} from "./StickyButton";

export {
	AccordionSection,
	type AccordionSectionSlots,
} from "./Accordion";
export {
	FaqAccordion,
	type Faq,
	type FaqAccordionItemClasses,
	type FaqAccordionProps,
	FAQ_ACCORDION_DEFAULT_ITEM_CLASSES,
	mergeFaqAccordionItemClasses,
} from "./FaqAccordion";
export {
	Gallery,
	type GalleryImage,
	type GalleryItemClasses,
	type GalleryProps,
	GALLERY_DEFAULT_ITEM_CLASSES,
	mergeGalleryItemClasses,
} from "./Gallery";
export {
	Testimonials,
	type Testimonial,
	type TestimonialsItemClasses,
	type TestimonialsProps,
	TESTIMONIALS_DEFAULT_ITEM_CLASSES,
	mergeTestimonialsItemClasses,
} from "./Testimonials";
export {
	CategoryTiles,
	categoryAnchor,
	type CategoryTilesItemClasses,
	type CategoryTilesProps,
	CATEGORY_TILES_DEFAULT_ITEM_CLASSES,
	mergeCategoryTilesItemClasses,
} from "./CategoryTiles";

// Design primitives from the Modish checklist (ZOR-402) — every site inherits
// these; none of them are meant to be re-forked per franchise.
export {
	Section,
	type SectionItemClasses,
	type SectionProps,
	SECTION_DEFAULT_ITEM_CLASSES,
	mergeSectionItemClasses,
} from "./Section";
export {
	PageHero,
	type PageHeroSize,
	type PageHeroItemClasses,
	type PageHeroProps,
	PAGE_HERO_DEFAULT_ITEM_CLASSES,
	mergePageHeroItemClasses,
	heroHeightClass,
	heroTitleTypeClass,
} from "./PageHero";
export {
	PhotoBlock,
	type PhotoBlockItemClasses,
	type PhotoBlockProps,
	PHOTO_BLOCK_DEFAULT_ITEM_CLASSES,
	mergePhotoBlockItemClasses,
} from "./PhotoBlock";
export {
	Button,
	type ButtonVariant,
	type ButtonWidth,
	type ButtonItemClasses,
	type ButtonProps,
	BUTTON_DEFAULT_ITEM_CLASSES,
	mergeButtonItemClasses,
	buttonWidthClass,
} from "./Button";
export {
	NavLink,
	type NavLinkItemClasses,
	type NavLinkProps,
	NAV_LINK_DEFAULT_ITEM_CLASSES,
	mergeNavLinkItemClasses,
	isNavLinkActive,
} from "./NavLink";

export {
	OrderPanel,
	type OrderPanelClasses,
	type OrderPanelItemClasses,
	type OrderPanelProps,
	ORDER_PANEL_DEFAULT_ITEM_CLASSES,
	mergeOrderPanelItemClasses,
} from "./OrderPanel";

