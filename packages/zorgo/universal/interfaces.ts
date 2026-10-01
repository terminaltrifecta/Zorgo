import { OutboundMessage } from "./messagingSchemas";
import type { MonthlyReportData, PortionScheme, PrintTimings, ReceiptConfig } from "./schemas";
import type { EventRow } from "./log";

// Conditionally import InterfaceType if star-io10 is available
type InterfaceType = any;

// Franchise Interface
export interface Franchise {
	franchise_id: number;
	name: string;
	manager_id?: string;
	design_id?: number; // Reference to franchise_branding table
	site_url?: string;
}

// Franchise Design Interface
export interface FranchiseBranding {
	design_id: number;
	franchise_id: number;
	primary: string;
	accent: string;
	backgroundBase: string;
	fontFamily: string;
	foreground?: string; // derived
	primaryForeground?: string; // derived
	accentForeground?: string; // derived
	created_at?: string;
	updated_at?: string;
}

// Menu Interfaces
export type LocationStatus = "active" | "permanently_closed";

export interface LocationData {
	franchises: Franchise[];
	locations: Location[];
}

export interface Location {
	location_id: number;
	franchise_id: number;
	name: string; // Location name (public schema uses 'name')
	address?: string;
	/** Public storefront number, as staff typed it. Display only. */
	phone?: string;
	/** Stops customer-facing orders (website, kiosk). POS orders still go through. */
	force_close?: boolean;
	/** Pauses delivery at this location without touching the franchise's delivery config. */
	delivery_paused?: boolean;
	status?: LocationStatus | null; // null treated as active

	// Sales-v3 map coordinates — nullable, backfilled manually. See docs/sales/CONTEXT.md.
	lat?: number | null;
	lng?: number | null;

	// these are temporary and for the website to function properly
	stripe_account_id?: string;
	stripe_location_id?: string;

	monday_open?: string;
	monday_close?: string;
	tuesday_open?: string;
	tuesday_close?: string;
	wednesday_open?: string;
	wednesday_close?: string;
	thursday_open?: string;
	thursday_close?: string;
	friday_open?: string;
	friday_close?: string;
	saturday_open?: string;
	saturday_close?: string;
	sunday_open?: string;
	sunday_close?: string;
}

export interface Place {
	place_id: string;
	name: string;
	lat: number;
	lng: number;
	address?: string;
	user_ratings_total?: number;
	category?: string;
	types?: string[];
	business_status?: "OPERATIONAL" | "CLOSED_TEMPORARILY" | "CLOSED_PERMANENTLY";
	block_id?: string | null;
}

/** Row from `public.location_closures` (per-day overrides). */
export interface LocationClosure {
	id: number;
	franchise_id: number;
	location_id: number;
	orders_closed: boolean;
	catering_closed: boolean;
	date: string;
}
export interface Employee {
	employee_id: number;
	first_name: string;
	last_name: string;
	phone_number: number;
	pin: number;
	display_name: string;
	franchise_id: number;
	email: string;
	config?: Record<string, unknown> | null;
	user_id?: string | null;
	pay_rate?: number | null;
}

// Helper to get location display name
export function getLocationDisplayName(location: Location): string {
	return location.name || "Unnamed Location";
}

/** Single source for ordering channels (website, kiosk, POS). Values match DB strings. */
export enum Platforms {
	Website = "website",
	Kiosk = "kiosk",
	Pos = "pos",
	KitchenDisplay = "kitchen_display",
}

export type VisibilityEffect = "include" | "exclude";
export type MenuVisibilityMode = "runtime" | "preview" | "editor";

export type VisibilityVariable = "dayOfWeek" | "currentTime" | "platform";

export type VisibilityDayCode = "m" | "t" | "w" | "th" | "f" | "sa" | "su";

export type VisibilityLogicalOperator = "and" | "or";

export type VisibilityDayOperator = "is_any_of" | "is_not_any_of";

export type VisibilityTimeOperator =
	| "before"
	| "after"
	| "between"
	| "on_or_before"
	| "on_or_after";

export type VisibilityPlatformOperator = "is" | "is_not" | "is_any_of";

export interface VisibilityEvaluationContext {
	dayOfWeek: VisibilityDayCode;
	currentTime: string;
	platform: Platforms;
}

export interface VisibilityDayRuleNode {
	id: string;
	type: "rule";
	variable: "dayOfWeek";
	operator: VisibilityDayOperator;
	value: VisibilityDayCode[];
}

export interface VisibilityTimeRangeValue {
	start: string;
	end: string;
}

export interface VisibilityTimeRuleNode {
	id: string;
	type: "rule";
	variable: "currentTime";
	operator: VisibilityTimeOperator;
	value: string | VisibilityTimeRangeValue;
}

export interface VisibilityPlatformRuleNode {
	id: string;
	type: "rule";
	variable: "platform";
	operator: VisibilityPlatformOperator;
	value: Platforms | Platforms[];
}

export type VisibilityRuleNode =
	| VisibilityDayRuleNode
	| VisibilityTimeRuleNode
	| VisibilityPlatformRuleNode;

export interface VisibilityConditionGroupNode {
	id: string;
	type: "group";
	name?: string | null;
	operator: VisibilityLogicalOperator;
	children: VisibilityConditionNode[];
}

export interface VisibilityConstantNode {
	id: string;
	type: "constant";
	value: boolean;
	keyword: "never" | "always";
}

export type VisibilityConditionNode =
	| VisibilityRuleNode
	| VisibilityConditionGroupNode
	| VisibilityConstantNode;

export interface VisibilityConditionDocument {
	version: 1;
	root: VisibilityConditionGroupNode;
}

export interface VisibilityConditionGroup {
	id: number;
	franchise_id: number;
	name: string;
	platform: Platforms;
	condition: VisibilityConditionDocument;
	display_label?: string | null;
	condition_version?: number;
	created_at?: string;
	updated_at?: string;
}

export interface VisibilityConditionGroupAssignment {
	id: number;
	visibility_condition_group_id: number;
	effect: VisibilityEffect;
	category_id?: number | null;
	base_item_id?: number | null;
	item_id?: number | null;
	created_at?: string;
	visibility_condition_groups?: VisibilityConditionGroup | null;
}

export interface MenuStoreStartOptions {
	franchiseId?: number;
	platform?: Platforms;
	visibilityMode?: MenuVisibilityMode;
}

// Curated display position. Null/absent means "no opinion" and the query's
// tiebreak decides — see getMenu in utils/menuUtils.ts, which is the only place
// any of these are read.
export interface Category {
	category_id: number;
	name: string;
	is_catering?: boolean;
	rules: Rule[];
	sort_index?: number | null;
	active_promo_id?: number; // Tells the UI to highlight the category card or add a badge
}

export interface ItemVariant {
	item_id: number;
	name: string;
	price: number; // Price in cents
	components?: Component[];
	base_item_id?: number;
	rules?: Rule[];

	// How this size may be cut. Per-variant on purpose: a 6" personal pizza isn't
	// splittable while the 14" is. null/absent = not portionable.
	portion_scheme_id?: number | null;
	portion_scheme?: PortionScheme | null; // joined by the menu payload

	sort_index?: number | null; // falls back to price ascending, not name — see getItems
	display_price?: number; // The calculated promotional price
	active_promo_id?: number; // The promo driving this variant discount
}

export interface BaseItemImage {
	image_id: number;
	base_item_id: number;
	alias: string;
	raw_path?: string | null;
	processed_path?: string | null;
	sort_index?: number;
	// stamped by a site's prebuild when the image was downloaded into public/
	local_key?: string | null;
}

export interface BaseItem {
	base_item_id: number;
	category_id: number;
	franchise_id: number;
	name: string;
	images?: BaseItemImage[];
	description?: string | null;
	sort_index?: number | null;
}

export interface MenuItem {
	base_item_id: number;
	category_id: number;
	franchise_id: number;
	name: string;
	per_person?: boolean | null; // whether this item's price scales per attendee (catering only); does not itself signify catering — see is_catering
	images?: BaseItemImage[];
	variants: ItemVariant[]; // Array of variants for this base item
	rules: Rule[];
	description?: string | null;
	sort_index?: number | null;
	active_promo_id?: number; // Lets the UI badge an item when any variant has a promo

	is_catering?: boolean;
}

// Component System

export interface ScalingBehavior {
	headcount_threshold: number; // minimum number of people until starting amount begins (0 before this, starting amount at or after this)
	starting_amount: number; // the starting value of the component when headcount_threshold is reached
	step_interval: number; // how many people must increase before the step_size is added
	step_size: number; // the amount to add for each step_interval transition
	maximum: number | null; // a cap for the amount.
}

export interface Component {
	id: number;
	servings_per_item?: number;
	is_base?: boolean;
	price_per_serving?: number;
	franchise_id?: number;
	component_type_id: number;
	serving_weight?: number;
	name: string;
	item_id?: number;
	prep_ahead?: boolean;
	measurement_type?: "weight" | "count";
	display_unit?: string;
	behavior?: ScalingBehavior;
}

export interface ComponentType {
	id: number;
	type_name: string;
}

export interface Ingredient {
	ingredient_id: number;
	name: string;
	price: number;
}

// Rule System - The heart of customization
export interface Rule {
	rule_id?: number;

	item_id?: number; // one of these three will be selected.
	base_item_id?: number;
	category_id?: number;

	group_name: string; // "Choose your flavor", "Select Two Sides"
	min_selection: number;
	max_selection?: number;
	included_quantity: number; // How many are free with base price
	is_portionable?: boolean; // Toppings can be split across sections; crust/size can't
	sort_index?: number | null; // group order within one attachment level
	items?: RuleItem[]; // For item-based rules (sides, add-ons)
	components?: RuleComponent[]; // For component-based rules (flavors, toppings)
}

// RuleItem and RuleComponent share one sort_index sequence: a rule's options are
// a single list to the customer even though they come from two tables, so
// ruleOptionDefs merges them on this column.
export interface RuleItem {
	item_id: number;
	name: string;
	quantity: number;
	upcharge_price: number; // Additional cost beyond included quantity
	description?: string | null;
	behavior?: ScalingBehavior;
	sort_index?: number | null;
}

export interface RuleComponent {
	component_id: number;
	name: string;
	quantity: number;
	upcharge_price: number;
	description?: string | null;
	behavior?: ScalingBehavior;
	serving_weight?: number;
	sort_index?: number | null;
}

// UI-renderable rule option, produced by useItemCustomization: a rule item/
// component def plus the live selection state and a toggle handler.
export interface CustomizationOption {
	key: string;
	id: number;
	type: "item" | "component";
	name: string;
	description?: string | null;
	upcharge: number;
	selected: boolean;
	disabled: boolean;
	toggle: () => void;
	/** Section this option currently targets; null when editing the whole item. */
	portion?: string | null;
	/** Section indices this option already covers, for shading the picker. */
	coveredSections?: number[];
	/** Already applied to the whole item, so individual sections are moot. */
	coveredWhole?: boolean;
}

// UI-renderable rule group: a Rule plus computed selection state and its
// renderable options. Narrows rule_id to required (always resolved in the hook).
export interface CustomizationRule extends Rule {
	rule_id: number;
	max: number;
	/** Weighted, not a row count: two halves of one topping count as 1. */
	selectedCount: number;
	satisfied: boolean;
	/** "Choose 1. Select up to 5. 1 included" — the rule's limits in words. */
	subtext: string;
	message: () => string | null;
	options: CustomizationOption[];
	/** This rule can be applied per-section under the item's scheme. */
	portionable?: boolean;
}

// Order Interfaces
export interface OrderItem {
	item_id: number;
	base_item_id: number;
	name: string; // Add name field that was missing
	/** locale -> translated name, e.g. {ar: "..."}. Set by attachOrderTranslations
	 *  when the order's franchise has non-English receipt languages configured. */
	name_translations?: Record<string, string>;
	quantity: number;
	price: number;
	display_price?: number; // Visual hint: per-unit effective price after item discount. UI only.
	order_item_id?: number;
	category_id: number;
	category_name?: string;
	is_catering?: boolean; // From base_items.is_catering flag
	/** When true, each unit counts toward catering headcount minimums (menu `per_person`). */
	per_person?: boolean | null;
	components?: OrderComponent[]; // All components (base + selected)
	selections?: RuleSelection[]; // Track all rule-based selections
	comments?: string;
	// Joined by ORDER_SELECT. Present = this line was portionable, so receipts,
	// the POS and the email group its selections by section. See docs/portions.md §8.
	portion_scheme?: PortionScheme | null;

	status?: "removed" | "modified"; // default case --> added

	applied_promo_id?: number; // Tracks the menu-level promo applied to this line item
	discount_amount?: number;  // The physical amount (in cents) taken off this specific item
}

export interface OrderComponent extends Component {
	quantity_servings: number;
	upcharge?: number;
	rule_id?: number;
	portion?: string | null; // "<index>/<divisions>"; absent = the whole item
}

export interface RuleSelection {
	rule_id: number;
	group_name?: string;
	selections: Selection[];
}

export interface Selection {
	type: "item" | "component";
	id: number; // item_id or component_id based on type
	quantity: number; // Handles multiple of same selection
	upcharge: number; // Track individual upcharges
	serving_price?: number;
	name: string;
	status?: "removed" | "modified" | "added";
	portion?: string | null; // "<index>/<divisions>"; absent = the whole item
	// Component metadata — only populated when type === "component"
	component_type_id?: number;
	serving_weight?: number;
	measurement_type?: "weight" | "count";
	display_unit?: string;
	/** Only populated when type === "item" and the item has its own recipe (item_components). */
	components?: OrderComponent[];
}

export interface SelectedItem {
	order_item_id: number;
	rule_id: number;
	quantity: number;
	upcharge: number;
	serving_price?: number;

	item?: ItemVariant;
}

export interface SelectedComponent {
	order_item_id: number;
	rule_id: number;
	quantity: number;
	upcharge: number;
	serving_price?: number;

	component?: { component_id: number; name: string };
}

export type MarketingChannel = "sms" | "email";

export type MarketingConsentStatus = "subscribed" | "unsubscribed";

export interface MarketingConsent {
	id?: string;
	franchise_id: number;
	customer_id: number;
	channel: MarketingChannel;
	status: MarketingConsentStatus;
	consent_source: string;
	consented_at?: string | null;
	revoked_at?: string | null;
	created_at?: string;
	updated_at?: string;
	metadata?: Record<string, unknown>;
}

export interface Customer {
	customer_id?: number;
	first_name: string;
	last_name?: string;
	phone: string;
	email?: string;
	// Compatibility input field while checkout still uses a single opt-in control.
	allow_marketing?: boolean;
}

export interface OrderMeta {
	ready_at?: Date | string | null;
	requested_minutes?: number | null;
	is_scheduled?: boolean;
	is_catering?: boolean;
	is_third_party?: boolean;
	source?: string;
	tags?: string[];
	name_override?: string;
}

export interface Order {
	order_id: number;
	order_code?: string;
	customer: Customer;

	location_id: number;
	location_name?: string;
	franchise_id?: number; // TODO: make this required + update call sites

	method_id: number; // kiosk, pos, etc
	type_id: number; // delivery, pickup, dine-in
	time_placed: Date; // Unix timestamp
	time_requested?: string;
	items: OrderItem[];
	order_status: number;
	is_catering?: boolean;
	promo_code?: string;
	charges: Charge[];
	subtotal?: number;
	total?: number;
	tax?: number;
	service_fee?: number;
	discount?: number;
	tip?: number;
	meta?: OrderMeta;
	/** Single-line mailing-style address when order is delivery (e.g. "123 Main St, City, MI 48103"). */
	delivery_address?: string;
	/** Cents. Stored at order time so config changes don't rewrite history. Included in `total`. */
	delivery_fee?: number;
	/** Coordinates of `delivery_address`, captured from the Places selection. Null when typed freehand. */
	delivery_lat?: number | null;
	delivery_lng?: number | null;
	revision?: number;
	updated_at?: Date | string;
	table_number?: number;
}

export type DetailedOrder = Order & { events: EventRow[]; actorNames?: Record<string, string> }

export interface Charge {
	id?: number;
	order_id?: number;
	total: number;
	subtotal: number;
	tax: number;
	tip?: number;
	discount?: number;
	service_fee?: number;
	/** Cents. Portion of this charge allocated to the order's delivery fee. */
	delivery_fee?: number;
	charge_id?: string;
	charge_status?: number; // 1 = successful, 2 = pending, 3 = refunded, 4 = voided, 5 = payment_queued (catering: card saved, awaiting confirmation), 6 = failed (catering)
	created_at?: Date;
	payment_method?: string;
	refund_amount?: number;
	refunded_at?: Date | string;
	refund_id?: string;
	drawer_session_id?: number;
	setup_intent_id?: string;
	stripe_payment_method_id?: string;
	stripe_customer_id?: string;
}

export type OrderModifyPaymentAction =
	| "none"
	| "collect_additional_payment"
	| "refund_processed"
	| "cash_payout_required";

export interface OrderModifyPaymentImpact {
	amount_already_paid: number;
	updated_total: number;
	delta_cents: number;
	requires_confirmation: boolean;
	action: OrderModifyPaymentAction;
	message: string;
	overpaid_cash_requires_drawer?: boolean;
}

export interface OrderModifyPreviewRequest {
	order: Order;
	expectedRevision?: number;
	clientEditSessionId?: string;
}

export interface OrderModifyCommitRequest
	extends OrderModifyPreviewRequest {
	confirmedPaymentImpact?: OrderModifyPaymentAction;
}

export interface OrderModifyPreviewResponse {
	order: Order;
	paymentImpact: OrderModifyPaymentImpact;
	requiresConfirmation: boolean;
}

export interface OrderModifyCommitResponse
	extends OrderModifyPreviewResponse {
	paymentAction: OrderModifyPaymentAction;
	didRefund: boolean;
	didVoidPendingCharges: boolean;
	cashPayoutAmount?: number;
}

export interface Promotion {
	id?: number;
	created_at?: string;
	/** Platforms where this promotion applies; omit, null, [], or all enum values => all platforms. Persist [] for “all”. */
	platforms?: Platforms[] | null;
	name: string;
	description?: string;
	discount_value: number;
	promotion_type_id: number;
	franchise_id?: number;
	location_id: number | null;
	customer_group_id?: number;
	is_automatic: boolean;
	promo_code: string | null;
	start_date: Date | null;
	end_date: Date | null;
	schedule_details_json: PromotionScheduleDetails;
	min_purchase_amount?: number | null;
	min_purchase_quantity?: number | null;
	discount_target_type: "category" | "item" | "item_variant" | null;
	discount_target_ids?: number[];
	is_active: boolean;
	/** When true, only applies to catering orders. Uses sigmoid bulk discount when min_purchase_quantity is set. */
	is_catering_only?: boolean | null;
}

export interface PromotionScheduleDetails {
	days?: number[]; // 1-31 for monthly, 1-7 for weekly
	interval: "weekly" | "monthly" | "daily";
	start_time?: string; // daily start time
	end_time?: string; // daily end time
}

// Printer Interfaces


export interface Error {
	message: string;
	code: string;
	level: "info" | "warning" | "error";
}


// the types of data a single data point can hold
export type MetricDataTypes =
	| "number"
	| "integer"
	| "string"
	| "currency"
	| "date"
	| "time";

export interface DataPoint {
	metricId: number; // use this to determine type of data
	franchiseId: number;
	locationId?: number[];
	metricRequestIndex?: number;

	properties: any[];
}

// defines the metric and the shape of datapoint it returns
export interface Metric {
	metricId: number; // metric id in db
	metricName: string; // name of metric
	metricTypeId: number;
	primaryPropertyIndex: number; // index of the primary property in the properties array
	propertyBeingSorted: number;
	sortOrder: boolean;
	properties: {
		dataName: string;
		dataType: MetricDataTypes;
		sortable: boolean;
	}[];
}

export interface MetricUIDataPoint extends DataPoint {
	// unformatted values used for sorting / calculations
	rawProperties?: any[];
}

export interface MetricUIData {
	dataPoints: MetricUIDataPoint[] | null;
	metricConfig: Metric | null;
	stats: MetricStats[];
}

export interface MetricStats {
	min: string | number;
	max: string | number;
	mean: string | number;
	stdDev: number;
	median: string | number;
	sum: string | number;
	count: number;
}

export type MetricStatsProperty = keyof MetricStats;

export type CardConfig =
	| {
		id: number;
		metricId: number;
		type: "graph";
		title: string;
		propertyIndex: number;
		stat: MetricStatsProperty;
	}
	| {
		id: number;
		metricId: number;
		type: "list";
		title: string;
	};

export interface RawStats {
	min: number;
	max: number;
	mean: number;
	stdDev: number;
	median: number;
	sum: number;
	count: number;
}

// Device Health & Error Logging
export type AppSource = "kiosk" | "pos" | "kitchen_display";

export type JsonValue =
	| string
	| number
	| boolean
	| null
	| JsonValue[]
	| { [key: string]: JsonValue };

export type deviceSettingsJson = Partial<Record<AppSource, JsonValue>>;

export type DeviceSettings = {
	device_id: number;
	settings: deviceSettingsJson | null;
};

export interface DeviceRecord {
	device_id: number;
	device_type: number;
	location_id: number;
	device_name: string | null;
	active: boolean;
	android_id: string | null;
	last_seen: string | null;
	auth_secret_hash?: string | null;
	auth_user_id?: string | null;
	app_source?: string | null;
}

export interface LogEntry {
	level: "info" | "warn" | "error";
	message: string;
	timestamp: string;
}

export interface DeviceErrorPayload {
	stack_trace: string;
	log_history: LogEntry[];
}

export type RecommendationStrategy = "top_items" | "discover";

export interface RecommendationRequest {
	userKey: string;
	locationId: number;
	topK?: number;
	strategy?: RecommendationStrategy;
	sampleSize?: number;
	seed?: number;
}

export interface RecommendationResult {
	item: OrderItem;
	base_item_id: number;
	description?: string | null;
	final_score?: number;
	score?: number;
	probability?: number;
	ingredient_score?: number;
	molecular_score?: number;
}

export interface ActivePersonality {
	name: string;
	confidence: number;
	// ML API may return additional personality metadata not yet in the typed contract
	[key: string]: unknown;
}

export interface RecommendationMetadata {
	model?: string;
	embeddingDim?: number;
	checkpointPath?: string | null;
	checkpointName?: string | null;
	checkpointVersion?: string | null;
	scorer?: string;
	servedAt?: string;
	locationId?: number;
	[key: string]: unknown;
}

export interface RecommendationResponse {
	ok: boolean;
	locationId: number;
	strategy: RecommendationStrategy;
	recommendations: RecommendationResult[];
	metadata?: RecommendationMetadata | null;
	activePersonality?: ActivePersonality | null;
}

export interface DeviceError {
	id: number;
	device_id: number;
	location_id: number | null;
	app_source: string;
	app_version: string;
	error_message: string;
	payload: DeviceErrorPayload;
	critical: boolean;
	created_at: string;
}

// ===== INVENTORY MANAGEMENT =====

export type InventoryReferenceType = "ingredient" | "component" | "misc";
export type InventoryTransactionType =
	| "order_deduction"
	| "supplier_delivery"
	| "manual_restock"
	| "manual_correction"
	| "waste"
	| "batch_prep";

export interface InventoryTransaction {
	id: number;
	location_id: number;
	franchise_id: number;
	reference_type: InventoryReferenceType;
	reference_id: number;
	reference_name: string;
	transaction_type: InventoryTransactionType;
	quantity_change: number;
	current_stock: number;
	display_unit?: string;
	order_id?: number;
	component_id?: number;
	component_name?: string;
	confidence_score?: number;
	notes?: string;
	created_at: string;
}

export type ServingSizeSource =
	| "ai_init"
	| "pos_feedback"
	| "manual_override"
	| "algorithmic";

export interface ServingSizeTransaction {
	id: number;
	component_id: number;
	ingredient_id: number;
	estimated_grams: number;
	confidence_score?: number;
	verified: boolean;
	source: ServingSizeSource;
	notes?: string;
	created_at: string;
}

export interface ZorgoIngredient {
	id: number;
	name: string;
}

export interface FranchiseIngredient {
	id: number;
	name: string;
	zorgo_ingredient_id: number;
}

export interface ItemRecipeRow {
	componentId: number;
	componentName: string;
	servingsPerItem: number;
}

export interface RecipeComponentChoice {
	id: number;
	name: string;
	prep_ahead: boolean;
}

export interface StockItem {
	referenceId: number;
	referenceType: InventoryReferenceType;
	name: string;
	currentQuantity: number;
	lowThreshold: number;
	displayUnit?: string;
}

export interface ForecastItem {
	referenceId: number;
	referenceType: "ingredient" | "component";
	name: string;
	currentStock: number;
	displayUnit: string | null;
	gramsPerUnit: number | null;
	hoursUntilEmpty: number | null;
	comfortableLevel: number | null;
	restockCount: number;
	status: "green" | "yellow" | "red";
}

export interface UnitOption {
	id: number;
	name: string;
	grams_per_unit: number;
	is_default: boolean;
	source: "manual" | "ai_suggested";
}

export interface ConfidenceEntry {
	key: string;
	referenceType: string;
	referenceId: number;
	score: number | null;
	verified: boolean;
	correctionCount: number;
}

export interface AnalyticsData {
	confidence: ConfidenceEntry[];
	vectors: Record<string, number[]>;
}

// ===== DRAWER / PRINTER =====

export interface DrawerTransaction {
	id: number;
	sessionId: number;
	amount: number; // always positive, cents
	type: "deposit" | "withdrawal";
	note?: string;
	createdAt: string;
}

export interface DrawerReportData {
	session: PastSession;
	transactions: DrawerTransaction[];
	charges: Charge[];
}

// for universal commands that shall be called for both star and epson printers
export interface PrinterActions {
	onConnect: () => {},
	onDisconnect: () => {},
	onStatusCheck: () => {},
	onError: () => {},
	onPrint: () => {},
	getDeviceInfo: () => {}
	getDeviceStatus: () => {}
}

export interface Printer {
	id: string;
	name: string;
	device: unknown; // StarPrinter | DeviceInfo, object on which we print
	provider: "star" | "epson";
	PrinterConfig: PrinterInfo;
}

export interface PrinterInfoProperty {
	name: string;
	type: 'boolean' | 'number' | 'number_array' | 'readonly' | 'object' | 'select';
	value: any | null;
	min?: number;
	max?: number;
	step?: number;
	options?: string[];
}


export interface PrinterInfo {
	interfaceType: PrinterInfoProperty;
	acceptsAutoPrint: PrinterInfoProperty;
	acceptsManualPrint: PrinterInfoProperty;
	acceptedCategoryIds: PrinterInfoProperty;
	receiptType: PrinterInfoProperty;
	isConnnected: PrinterInfoProperty;
	dpi: PrinterInfoProperty;
	verticalScale: PrinterInfoProperty;
	threshold: PrinterInfoProperty;
	effectDiffussion: PrinterInfoProperty;
	model: PrinterInfoProperty;
	status: PrinterInfoProperty;
	error: PrinterInfoProperty;
}

// The subset of PrinterInfo that is user-configurable and safe to persist across sessions.
// Excludes transient/readonly fields: isConnnected, status, error, interfaceType, model.
export type PersistedPrinterConfig = Pick<PrinterInfo,
	| "acceptsAutoPrint"
	| "acceptsManualPrint"
	| "receiptType"
	| "dpi"
	| "verticalScale"
	| "threshold"
	| "effectDiffussion"
	| "acceptedCategoryIds"
> & {
	wasConnected?: boolean;
	model?: string;
};



export interface DrawerTransaction {
	id: number;
	sessionId: number;
	amount: number; // always positive, cents
	type: "deposit" | "withdrawal";
	note?: string;
	createdAt: string;
}

export interface PastSession {
	id: number;
	locationId: number;
	status: "closed";
	startingCashAmount: number;
	openedAt: string;
	closedAt: string;
	expectedCashAmount: number;
	actualCashAmount: number;
	varianceAmount: number;
}

export interface PastSessionDetails {
	transactions: DrawerTransaction[];
	charges: Charge[];
}

// output of processor. one job corresponds to one printer.
export interface PrintJob {
	id: string; // generated on object init
	data: PrintOrderRequest | PrintDrawerReportRequest | PrintMonthlyReportRequest | PrinterActionRequest;
	attempt: number;
	createdAt: number; // epoch ms — drives the flat 30-minute expiry, not the attempt count
	status: "pending" | "capturing" | "captured" | "printing" | "running" | "completed" | "failed";
	error: string | null;
	targetPrinterId: string | null; // null until a matching printer is resolved
	order_id?: number; // undefined for non-order jobs (drawer/monthly report, register action)
	order_code?: string;

	// properties for a receipt being processed. does not apply to actions.
	uri?: string;
	receiptStyle?: ReceiptConfig;
	componentLayoutCompleted?: boolean;

	// Stage-timing breakdown for the current attempt, reported on print_failed/
	// print_succeeded events. Set to all-null at job creation (PrintTimingsSchema.
	// parse({})); each field fills in as its stage is reached.
	timings: PrintTimings;
}


// input of processor. one request will generate one or more jobs.
interface PrintRequest {
	source: "auto" | "manual";
	requestedStyle?: "customer" | "kitchen" | "merchant";
}


export interface MessageResult {
	customer_id: number | null;
	first_name: string;
	last_name: string;
	email: string | null;
	phone_number: string | null;
	rendered_subject: OutboundMessage["rendered_subject"] | null;
	rendered_text: OutboundMessage["rendered_text"] | null;
	strategy_id: OutboundMessage["strategy_id"] | null;
	sent_at: OutboundMessage["sent_at"] | null;
	scheduled_for: OutboundMessage["scheduled_for"] | null;
	recipient_address: OutboundMessage["recipient_address"] | null;
	order_value: Order["total"] | null;
	status: "ignored" | "clicked" | "ordered" | "abandoned_cart" | "error";
}





export interface PrintOrderRequest extends PrintRequest {
	requestType: "PrintOrderRequest";
	order: Order;
	correction?: PrintOrderCorrectionRequest;
}

export interface PrintOrderCorrectionRequest {
	correctedOrder: Order;
	diffType: "add" | "correct"; // add emphasizes new items, correct crosses out all old items
}

export interface PrintDrawerReportRequest extends PrintRequest {
	requestType: "PrintDrawerReportRequest";
	drawerReport: DrawerReportData;
	correction?: PrintDrawerCorrectionRequest;
}

export interface PrintDrawerCorrectionRequest {
	correctedDrawerReport: DrawerReportData;
	diffType: "correct"; // users can only correct old drawer reports; first iteration will be visible on corrected receipt

}

export type { MonthlyReportData } from "./schemas";

export interface PrintMonthlyReportRequest extends PrintRequest {
	requestType: "PrintMonthlyReportRequest";
	report: MonthlyReportData;
}

export interface PrinterActionRequest extends PrintRequest {
	requestType: "PrinterActionRequest";
	action_name: "open_register";
	vendor: "star" | "epson";
	requiredMode: "kitchen" | "register" | "any";
}


export interface DynamicFormValues {
	firstName: string;
	lastName: string;
	email: string;
	phone: string;
	eventType: string;
	eventDate: string;
	startTime: string;
	eventLocation: string;
	guestCount: number;
	selectedItemIds: number[];
	additionalHours: number;
	notes: string;
	selectedChoice: string;
}

export type FormKeys = keyof DynamicFormValues;
/** Display-agnostic viewport state for any pan/zoom canvas. Center is in world units. */
export interface EditorView {
	zoom: number;
	centerX: number;
	centerY: number;
}

// Integrations — see docs/integrations/CONTEXT.md.
export type IntegrationProvider = "square";

export interface IntegrationConnection {
	id: number;
	franchise_id: number;
	provider: IntegrationProvider;
	external_merchant_id: string | null;
	token_expires_at: string | null;
	// access/refresh tokens are backend-only and intentionally absent here.
	created_at: string;
	updated_at: string;
}

export interface LocationIntegration {
	id: number;
	location_id: number;
	provider: IntegrationProvider;
	connection_id: number;
	external_location_id: string;
	enabled: boolean;
	created_at: string;
	updated_at: string;
}

export interface IntegrationOrder {
	id: number;
	order_id: number;
	provider: IntegrationProvider;
	external_order_id: string;
	external_version: number | null;
	sync_status: "synced" | "canceled";
	synced_at: string | null;
	created_at: string;
	updated_at: string;
}
