export { ZorgoProvider } from "./components/ZorgoProvider";

export {
	Menu,
	type MenuProps,
	type MenuDisplayType,
	type MenuAccordionItemClasses,
	type MenuAccordionItemStyles,
	ACCORDION_MENU_DEFAULT_SLOT_CLASSES,
	MENU_ACCORDION_NEUTRAL_ITEM_CLASSES,
	mergeMenuAccordionItemClasses,
} from "./components/menu/Menu";

export { ItemCustomizationModal } from "./components/itemCustomizationModal/ItemCustomizationModal";
export {
	ItemCustomizationView,
	type ItemCustomizationTone,
	type ItemCustomizationViewClassNames,
	type ItemCustomizationViewProps,
	itemMetadata,
	generateItemMetadata,
} from "./components/itemCustomizationView";
export { RecommendationCard, type RecommendationCardProps } from "./components/recommendation/RecommendationCard";
export {
	MenuPromotionsHeader,
	type MenuPromotionsHeaderProps,
} from "./components/promotions/MenuPromotionsHeader";

export type { MenuTheme } from "./theme";

export { ShortUrlPage } from "./components/ShortUrlPage";
export { default as Tips } from "./components/tips/Tips";
export { LocationSelector } from "./components/LocationSelector";
export type {
	LocationSelectorProps,
	LocationSelectorClassNames,
	LocationSelectorStyles,
} from "./components/LocationSelector";
export { CartPage } from "./components/cart";
export type {
	CheckoutTone,
	CheckoutToneStyles,
} from "./components/checkout/checkoutToneStyles";
export { isLocationClosed } from "./utils/menuUtils";
export { PaymentPage, type PaymentPageProps } from "./components/payment";
export { PaymentProcessedPage } from "./components/payment/PaymentProcessedPage";

export { useCart } from "./hooks/useCart";
export { useMenu, useGetCateringMenu } from "./hooks/useMenu";
export { useCateringConfig } from "./hooks/useCateringConfig";
export { useLocation } from "./hooks/useLocation";
export { usePayment } from "./hooks/usePayment";
export { usePromotions } from "./hooks/usePromotions";
export { useTracking } from "./hooks/useTracking";
export { useRecommendations } from "./hooks/useRecommendations";
export {
	useItemCustomization,
	type UseItemCustomizationOptions,
	type UseItemCustomizationReturn,
} from "./hooks/useItemCustomization";

export {
	CateringPreflightModal,
	DeliveryAddressField,
	formatDatetimeLocalValue,
	type CateringPreflightModalProps,
	type DeliveryAddressFieldProps,
} from "./components/catering";
export {
	getCateringCheckoutEligibility,
	isCateringFulfillmentComplete,
	isLocationOrderingBlockedAt,
	minScheduledDatetimeLocalForNotice,
	timeMeetsMinimumNotice,
	validateCateringPreflight,
	ORDER_TYPE_DELIVERY,
	ORDER_TYPE_TAKEOUT,
	SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS,
	type LocationClosure,
	type LocationOrderingBlockedOptions,
	type LocationOrderingKind,
} from "@zorgo";

export {
	calculateItemPrice,
	calculateOrderTotal,
} from "@zorgo/universal/utils/priceUtils";
export {
	calculatePromoDiscount,
} from "@zorgo/universal/utils/priceUtils";

export type {
	MenuItem,
	ItemVariant,
	Category,
	FranchiseCateringConfig,
	FranchiseDeliveryConfig,
	OrderItem,
	Order,
	Customer,
	Location,
	Component,
	Rule,
	RuleItem,
	RuleComponent,
	RuleSelection,
	Selection,
	OrderComponent,
	RecommendationRequest,
	RecommendationResponse,
	RecommendationResult,
	RecommendationStrategy,
	Promotion,
} from "@zorgo/universal/interfaces";
