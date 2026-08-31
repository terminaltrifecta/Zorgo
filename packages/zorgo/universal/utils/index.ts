export * from "./priceUtils";
export { formatPrice, formatPhone, formatAddOnPrice, formatCateringLineLabel } from "./receiptUtils";
export { supabase } from "./supabase";
export * from "./cateringUtils";
export * from "./orderUtils";
export * from "./orderPaymentUtils";
export * from "./ordersTimeRange";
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
} from "./authUtils";
export {
	createDeviceAuthStorage,
	type SecureStorage,
	type DeviceAuthStorage,
} from "./deviceAuthStorage";
export {
	fitPromosToMenu,
	getMenu,
	getRules,
	getComponents,
	getCateringBaseItemIds,
	getMenuExclusions,
	getBaseItemFromVariant,
	menuImageUrl,
	attachImages,
	type Menu,
	type MenuIds as MenuExclusionIds,
} from "./menuUtils";
export {
	menuItemNameToSlug,
	menuItemSlug,
	baseItemIdFromSlug,
	buildSlugParam,
	buildSlugParamsFromNames,
	getBaseMenuSlugRecordsByApiKey,
	getBaseMenuSlugParamsByApiKey,
	getBaseMenuSlugRecordBySlug,
	type BaseMenuSlugRecord,
	type MenuSlugParam,
} from "./menuSlugs";

export * from "./inventoryUtils";
export * from "./portionUtils";

export { default as testOrder } from "./testOrder.json";
export { default as mockSalesResponses } from "./mockSalesResponses.json";
// salesUtils moved to ../lib/sales/salesUtils.ts — re-exported via ../lib/index.ts
// (see universal/index.ts's `export * from "./lib"`), not from here.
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

export {
	getTablesBoundingBox,
	computeFitViewport,
	type TablesBoundingBox,
} from "./tableLayout";

export * from "./visibilityConditions";
export * from "./haptics";
export * from "./customerUtils";
export * from "./locationUtils";
export * from "./deviceSettingsUtils";
export * from "./userSettingsUtils";
export { getRandomColor, titleCase } from "./misc";
export { usePagedData } from "./usePagedData";
