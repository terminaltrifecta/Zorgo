export const SUPABASE_URL = "https://dhnpoxorllfdobwftkyb.supabase.co";

export const SUPABASE_ANON_KEY =
	"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRobnBveG9ybGxmZG9id2Z0a3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkwNTQxMDgsImV4cCI6MjA1NDYzMDEwOH0.zI8PwbgKwijHZ1QmxJqmaPrFvg02w1vOY2Qcs7SddzI";
// note that if data fetching doesnt work properly u need to use the service role key
// google login logic needs to be fixed for the kiosk
// i.e. you are forced to sign in if no account is present
export const ZORGO_PURPLE = "rgb(153,67,233)";

export const expoGoGoogleClientId =
	"959654249401-dm6nbi27rj605ul1nkt8o2imb8f7daff.apps.googleusercontent.com";

export const AGENT_URL = process.env.NODE_ENV === "production"
	? "https://api.zorgotech.com/agent"
	: "https://railway.zorgotech.com/agent";

export const API_BASE_URL = process.env.NODE_ENV === "production"
	? "https://api.zorgotech.com"
	: "https://railway.zorgotech.com";

/** Emails allowed to access developer-only metrics (e.g. /dashboard/developer). */
export const DEVELOPER_EMAILS = ["clawsorgo@gmail.com"] as const;

/** Metric IDs that require developer email auth (backend returns 403 otherwise). */
export const DEVELOPER_METRIC_IDS = new Set([
	"device_health",
	"device_health_device_detail",
	"system_errors_list",
]);

export function isDeveloperEmail(email?: string | null): boolean {
	return !!email && (DEVELOPER_EMAILS as readonly string[]).includes(email);
}

	/** KDS highlight window after a POS order modification lands via addOrders. */
export const MODIFICATION_HIGHLIGHT_MS = 8_000;
export const ORDER_STORE_CONSTANTS = {
	DEFAULTS: {
		PREP_MINUTES: 20, // default amount of time for prep
		PAST_HOURS: 24, // hours into the past orders are fetched for
		FUTURE_HOURS: 72 // hours into the future orders are fetched for 
	},
	ORDER_STATUS: {
		PREPARING: 1,
		COMPLETED: 2,
		CANCELLED: 4,
		PAID: 6,
		PARTIALLY_PAID: 7,
		/** KDS bump terminal -> POS treats as past-order. */
		KITCHEN_DONE: 9,
	},
	POS_METHOD_ID: 3,
	/** POS order realtime: refetch + recycle postgres_changes channel on this cadence. */
	LISTENER_SYNC_INTERVAL_MS: 60_000,
	ORDER_SELECT: `
	order_id, customer_id, location_id, order_method, order_type_id, table_number,
	time_placed, time_requested, order_status, subtotal, total, tax, service_fee, discount, revision, updated_at,

	charges (
		*
	),

	customers
	 (customer_id, first_name, last_name, phone_number, email),

	order_items
	 (
		order_item_id, item_id, quantity, price_at_order, order_id, comments, status,
		items (
			item_id, name, price,
			base_items (
				base_item_id, category_id,
				categories (category_id, name, is_catering)
			)
		),
		order_item_selected_items (
			order_item_id, rule_id, item_id, quantity, upcharge_price,
			items (
				item_id, name, price,
				base_items (
					base_item_id, category_id,
					categories (category_id, name, is_catering)
				)
			),
			item_rules (rule_id, group_name)
		),
		order_item_selected_components (
			order_item_id, rule_id, component_id, quantity, upcharge_price,
			components (id, name), item_rules (rule_id, group_name)
		),
		order_item_components (
			order_item_id, component_id, quantity_servings, is_base,
			components (id, name)
		)
	)
`,
};
