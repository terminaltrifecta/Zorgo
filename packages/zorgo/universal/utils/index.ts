export {
	calculateOrderTotal,
	calculateItemPrice,
	aggergateCharges,
	getBestPromoDiscount,
	calculatePromoDiscount,
	calculateOrderPromotionPricing,
	type AppliedItemPromotionDiscount,
	type OrderPromotionPricing,
	type OrderPromotionPricingSource,
	TAX_RATE,
	SERVICE_FEE_RATE,
	calculateDisplayTotalBeforeTip,
} from "./priceUtils";
export * from "./supabase";

export { getOrder, getOrderCharges, getOrderMethod } from "./orderUtils";
export { isOrderFullyPaidFromCharges } from "./orderPaymentUtils";
export { localDayOrderBounds } from "./ordersTimeRange";
export {
	fitPromosToMenu,
	getMenu,
	getMenuExclusions,
	type Menu,
	type MenuIds as MenuExclusionIds,
} from "./menuUtils";
export {
	menuItemNameToSlug,
	buildSlugParam,
	buildSlugParamsFromNames,
	getBaseMenuSlugRecordsByApiKey,
	getBaseMenuSlugParamsByApiKey,
	getBaseMenuSlugRecordBySlug,
	type BaseMenuSlugRecord,
	type MenuSlugParam,
} from "./menuSlugs";

export { default as testOrder } from "./testOrder.json";
export { trackPosTelemetry, type PosTelemetryArea } from "./trackPosTelemetry";
export {
	VisibilityConditionError,
	createVisibilityAlwaysNode,
	buildVisibilityEvaluationContext,
	createVisibilityConditionDocument,
	createVisibilityGroupNode,
	createVisibilityNeverNode,
	createVisibilityRuleNode,
	createVisibilityNodeId,
	describeVisibilityConditionGroup,
	evaluateVisibilityCondition,
	getDayOperatorOptions,
	getPlatformOperatorOptions,
	getVisibilityDayOptions,
	getVisibilityPlatformOptions,
	getVisibilityRuleVariableOptions,
	getTimeOperatorOptions,
	summarizeVisibilityCondition,
	validateVisibilityConditionDocument,
} from "./visibilityConditions";
