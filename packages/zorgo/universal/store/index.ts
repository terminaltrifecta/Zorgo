// Cart Management
export { default as CartStore } from "./CartStore";
export * from "./CartStore";

// Menu Management
export { default as MenuStore } from "./MenuStore";
export * from "./MenuStore";

// Order Management
export { default as OrderStore } from "./OrderStore";
export * from "./OrderStore";

// Location Management
export { default as LocationStore } from "./LocationStore";
export * from "./LocationStore";

// Auth Management
export { AuthStore } from "./AuthStore";

// Modal Management
export { default as ModalStore, useModalStore } from "./ModalStore";
export * from "./ModalStore";

// Payment (website ordering)
export { default as PaymentStore } from "./PaymentStore";
export * from "./PaymentStore";

// Website Core Management
export { default as WebsiteCoreStore } from "./WebsiteCoreStore";
export * from "./WebsiteCoreStore";

// Promotion Management
export * from "./PromotionStore";
export { default as PromotionStore } from "./PromotionStore";
export * from "./PromoUtils/hooks";

// Franchise Design Management
export { default as FranchiseDesignStore } from "./FranchiseDesignStore";
export * from "./FranchiseDesignStore";

// Branding Store
export { default as BrandingStore } from "./BrandingStore";

// Receipt Management
export { default as ReceiptStore } from "./ReceiptStore";
export * from "./ReceiptStore";

// Onboarding Management
export { default as OnboardingStore } from "./OnboardingStore";
export * from "./OnboardingStore";

// Inventory Management
export { default as InventoryStore } from "./InventoryStore";
export * from "./InventoryStore";


// Telemetry / Metrics
export {
	useTelemetryStore,
	useMetric,
	cacheKey,
	type MetricRequestParams,
} from "./TelemetryStore";

// Agent Alert Management
export { default as AgentAlertStore } from "./AgentAlertStore";
export * from "./AgentAlertStore";

// Agent Skill Config Management
export { default as AgentSkillConfigStore } from "./AgentSkillConfigStore";
export * from "./AgentSkillConfigStore";

// Recommendation Management
export { default as RecommendationStore } from "./RecommendationStore";
export * from "./RecommendationStore";

// Franchise Sales Intelligence
export { default as SalesStore } from "./SalesStore";
export * from "./SalesStore";
// Table Layout
export { default as TableStore } from "./TableStore";
export * from "./TableStore";

// Device Auth
export { default as DeviceStore, useDeviceId, useDeviceStatus, type DeviceStatus, type DeviceAdapter } from "./DeviceStore";

// Customer-facing single-order fetch/mutate (website, not POS — see OrderStore for that)
export { default as CustomerOrderStore } from "./CustomerOrderStore";
export * from "./CustomerOrderStore";
