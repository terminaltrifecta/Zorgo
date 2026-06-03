export {
	calculateOrderSubtotal,
	calculateOrderTotal,
	calculateItemPrice,
	aggergateCharges,
	getBestPromoDiscount,
	calculatePromoDiscount,
	type AppliedItemPromotionDiscount,
	classifyPromotion,
	type PromotionClass,
	TAX_RATE,
	SERVICE_FEE_RATE,
	calculateDisplayTotalBeforeTip,
} from "./priceUtils";
export * from "./supabase";

export {
	getOrder,
	getOrderCharges,
	getOrderMethod,
	getOrCreateCustomerID as resolveCustomerId,
	insertOrderItems,
	createOrderItemFromVariant,
	isOrderItemValid,
	getRuleSelectionMessage,
	toggleRuleSelection,
	toggleOrderItemComponent,
} from "./orderUtils";
export { isOrderFullyPaidFromCharges } from "./orderPaymentUtils";
export { localDayOrderBounds } from "./ordersTimeRange";
export {
	generateDeviceSecret,
	sha256Hex,
	createActivationRequest,
	getActivationStatus,
	fetchDeviceCredentials,
	DEVICE_SECRET_KEY,
	PENDING_DEVICE_SECRET_KEY,
	DEVICE_ACTIVATION_KEY,
	type DeviceActivationStatus,
	type DeviceActivationState,
	type DeviceCredentialsResponse,
} from "./deviceAuth";
export {
	createDeviceAuthStorage,
	type SecureStorage,
	type DeviceAuthStorage,
} from "./deviceAuthStorage";
export {
	fitPromosToMenu,
	getMenu,
	getMenuExclusions,
	getBaseItemFromVariant,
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

export {
	estimateUnit,
	estimateServings,
	listUnits,
	saveItemRecipe,
	fetchItemRecipe,
	fetchZorgoIngredients,
	fetchLocationIngredients,
	fetchTrackedComponentIds,
} from "./inventoryUtils";

export { default as testOrder } from "./testOrder.json";
export { trackPosTelemetry, type PosTelemetryArea } from "./trackPosTelemetry";
export {
	getTablesBoundingBox,
	computeFitViewport,
	type TablesBoundingBox,
} from "./tableLayout";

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
