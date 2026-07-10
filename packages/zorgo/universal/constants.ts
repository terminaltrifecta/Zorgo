export const SUPABASE_URL = "https://dhnpoxorllfdobwftkyb.supabase.co";

export const SUPABASE_ANON_KEY =
	"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRobnBveG9ybGxmZG9id2Z0a3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkwNTQxMDgsImV4cCI6MjA1NDYzMDEwOH0.zI8PwbgKwijHZ1QmxJqmaPrFvg02w1vOY2Qcs7SddzI";
export const ZORGO_PURPLE = "rgb(153,67,233)";

export const expoGoGoogleClientId =
	"959654249401-dm6nbi27rj605ul1nkt8o2imb8f7daff.apps.googleusercontent.com";

export const AGENT_URL = process.env.NODE_ENV === "production"
	? "https://api.zorgotech.com/agent"
	: "https://railway.zorgotech.com/agent";

export const SALES_API_URL = process.env.NODE_ENV === "production"
	? "https://sales.zorgotech.com" // TODO: set production URL when deployed
	: "http://localhost:4002";


/** Zorgo HQ — the origin for "distance from us" on sales leads. Hardcoded so no runtime geocoding is needed. */
export const HQ_ADDRESS = "4478 Bloomfield Drive, Sterling Heights, MI 48310";
export const HQ_LAT = 42.573383105854376;
export const HQ_LNG = -83.06426706069063;

export const API_BASE_URL =
	process.env.NODE_ENV === "production"
		? "https://api.zorgotech.com"
		: "https://staging.zorgo.ai";

/** Emails allowed to access developer-only metrics (e.g. /performance/developer). */
export const DEVELOPER_EMAILS = ["clawsorgo@gmail.com", "gmandwee@gmail.com"] as const;

export function isDeveloperEmail(email?: string | null): boolean {
	return !!email && (DEVELOPER_EMAILS as readonly string[]).includes(email);
}

export const ORDER_STORE_CONSTANTS = {
	DEFAULTS: {
		PREP_MINUTES: 20, // default amount of time for prep
		PAST_HOURS: 24, // hours into the past orders are fetched for
		FUTURE_HOURS: 72 // hours into the future orders are fetched for 
	},
	ORDER_STATUS: {
		STAGING: 10,
		PENDING: 1,
		COMPLETED: 2,
		CANCELLED: 4,
		PAID: 6,
		PARTIALLY_PAID: 7,
		KITCHEN_DONE: 9,
		CONFIRMED: 11,
		PREPARING: 12,
	},
	POS_METHOD_ID: 3,
	ORDER_TYPE: {
		DINE_IN: 1,
		TAKEOUT: 2,
		DELIVERY: 3
	},
	/** KDS edit highlight duration after a POS modification. */
	MODIFICATION_HIGHLIGHT_MS: 8_000,
	/** POS order realtime: refetch + recycle postgres_changes channel on this cadence. */
	LISTENER_SYNC_INTERVAL_MS: 60_000,
	ORDER_SELECT: `
	*,

	charges (
		*
	),

	customers
	 (customer_id, first_name, last_name, phone_number, email),

	order_items
	 (
		order_item_id, item_id, quantity, price_at_order, order_id, comments, status, applied_promo_id, discount_amount,
		items (
			item_id, name, price,
			base_items (
				base_item_id, category_id, name,
				categories (category_id, name, is_catering)
			)
		),
		order_item_selected_items (
			order_item_id, rule_id, item_id, quantity, upcharge_price,
			items (
				item_id, name, price,
				base_items (
					base_item_id, category_id, name,
					categories (category_id, name, is_catering)
				)
			),
			item_rules (rule_id, group_name)
		),
		order_item_selected_components (
			order_item_id, rule_id, component_id, quantity, upcharge_price,
			components (id, name, component_type_id), item_rules (rule_id, group_name)
		),
		order_item_components (
			order_item_id, component_id, quantity_servings, is_base,
			components (id, name, component_type_id)
		)
	)
`,
};

export const CHARGE_STATUSES = {
	SUCCESS: 1,
	PENDING: 2,
	REFUNDED: 3,
	VOIDED: 4,
	PAYMENT_QUEUED: 5,
	FAILED: 6
}
