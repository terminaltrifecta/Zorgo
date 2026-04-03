export { initializeZorgo, Zorgo } from "./init";

export {
	Menu,
	type MenuProps,
	type MenuDisplayType,
} from "./components/menu/Menu";

export { ItemCustomizationModal } from "./components/itemCustomizationModal/ItemCustomizationModal";

export type { MenuTheme } from "./theme";

export {
	ZorgoProvider,
	useZorgo,
	type ZorgoProviderProps,
} from "./components/ZorgoProvider";

export { useCart } from "./hooks/useCart";
export { useLocation } from "./hooks/useLocation";
export { useCustomer } from "./hooks/useCustomer";
export {
	useItemCustomization,
	type UseItemCustomizationReturn,
} from "./hooks/useItemCustomization";
export {
	useLocationSelection,
	type UseLocationSelectionReturn,
} from "./hooks/useLocationSelection";
export {
	usePayment,
	type UsePaymentReturn,
	type UsePaymentConfig,
} from "./hooks/usePayment";
export { useCheckout, type UseCheckoutReturn } from "./hooks/useCheckout";
export { usePromotions } from "./hooks/usePromotions";

export { ShortUrlPage } from "./components/ShortUrlPage";

export { createCartService } from "./services/cartService";

export { createPaymentService } from "./services/payment";
export { promotionService } from "./services/promotionService";
export { createRecommendationService } from "./services/recommendationService";

export { calculateItemPrice, calculateOrderTotal } from "./utils/priceUtils";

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
	RuleSelection,
	Selection,
	OrderComponent,
	RecommendationRequest,
	RecommendationResponse,
	RecommendationResult,
	RecommendationStrategy,
} from "@zorgo/universal/interfaces";
