export {
	ZorgoProvider,
	useZorgoContext,
	useZorgo,
} from "./components/ZorgoProvider";
export type { ZorgoConfig, ZorgoContextValue } from "./components/ZorgoProvider";

export {
	Menu,
	type MenuProps,
	type MenuDisplayType,
} from "./components/menu/Menu";

export { ItemCustomizationModal } from "./components/itemCustomizationModal/ItemCustomizationModal";

export type { MenuTheme } from "./theme";

export { ShortUrlPage } from "./components/ShortUrlPage";
export { default as Tips } from "./components/tips/Tips";
export { LocationSelector } from "./components/LocationSelector";
export type { LocationSelectorProps } from "./components/LocationSelector";
export { CartPage } from "./components/cart";
export { isLocationClosed } from "./utils/menuUtils";
export { PaymentPage, type PaymentPageProps } from "./components/payment";

export { useCart } from "./hooks/useCart";
export { useMenu } from "./hooks/useMenu";
export { useLocation } from "./hooks/useLocation";
export {
	usePayment,
	type UsePaymentReturn,
	type UsePaymentConfig,
} from "./hooks/usePayment";
export { usePromotions } from "./hooks/usePromotions";
export {
	useItemCustomization,
	type UseItemCustomizationReturn,
} from "./hooks/useItemCustomization";

export { calculateItemPrice, calculateOrderTotal } from "@zorgo/universal/utils/priceUtils";
export {
	calculatePromoDiscount,
	getPromotionDescription,
} from "@zorgo/universal/utils/orderUtils";

export type {
	MenuItem,
	ItemVariant,
	Category,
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
	Promotion,
} from "@zorgo/universal/interfaces";
