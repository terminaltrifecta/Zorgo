export * from "./priceUtils";
export { formatPrice, formatPhone } from "./receiptUtils";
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
	getComponents,
	getCateringBaseItemIds,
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

export * from "./inventoryUtils";

export { default as testOrder } from "./testOrder.json";
export { default as mockSalesResponses } from "./mockSalesResponses.json";
export {
	BaseTipSchema,
	IncentiveSchema,
	RiskSchema,
	TechProductSchema,
	EligibilityFactorSchema,
	EligibilityFactorsSchema,
	ELIGIBILITY_FACTORS,
	PIPELINE_STAGES,
	FranchiseEligibilitySchema,
	computeScore,
	scoreToLabel,
	valueToColor,
	toDisplaySections,
	type BaseTip,
	type Incentive,
	type Risk,
	type TechProduct,
	type EligibilityFactor,
	type EligibilityFactorKey,
	type EligibilityFactors,
	type PipelineStage,
	type Lead,
	type FranchiseEligibility,
	type DisplaySection,
	REJECT_FILTER_VERSION,
	CALENDAR_STALE_DAYS,
	H3_RESOLUTION,
	COST_PER_RESTAURANT_RESEARCH,
	BLOCK_STATUSES,
	BLOCK_DISPLAY_STATUSES,
	BLOCK_DISPLAY_STATUS_COLORS,
	isBlockStale,
	getBlockDisplayStatus,
	type SalesBlock,
	type BlockStatus,
	type BlockStaleReason,
	type BlockStaleness,
	type BlockDisplayStatus,
} from "./salesUtils";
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
export { getRandomColor, titleCase } from "./misc";
export { usePagedData } from "./usePagedData";
export { loadGoogleMapsScript } from "./loadGoogleMapsScript";
