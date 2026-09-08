// Env first, hardcoded production second — the same shape POS and kiosk already
// use in their own config/environment.ts. Both bundlers inline these by literal
// name (Next NEXT_PUBLIC_*, Expo EXPO_PUBLIC_*), so the lookups have to stay
// written out; a destructured or computed read is not substituted. Without this
// the two vars zorgo_site/.env already declares were dead, and pointing any app
// at a Supabase preview branch meant editing this file.
export const SUPABASE_URL =
	process.env.NEXT_PUBLIC_SUPABASE_URL ||
	process.env.EXPO_PUBLIC_SUPABASE_URL ||
	"https://dhnpoxorllfdobwftkyb.supabase.co";

export const SUPABASE_ANON_KEY =
	process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
	process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
	"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRobnBveG9ybGxmZG9id2Z0a3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkwNTQxMDgsImV4cCI6MjA1NDYzMDEwOH0.zI8PwbgKwijHZ1QmxJqmaPrFvg02w1vOY2Qcs7SddzI";
export const ZORGO_PURPLE = "rgb(153,67,233)";

export const expoGoGoogleClientId =
	"959654249401-dm6nbi27rj605ul1nkt8o2imb8f7daff.apps.googleusercontent.com";

// replace instances of API_BASE_URL with env enum
export enum Environments {
	Production = "https://api.zorgotech.com",
	Staging = "https://staging.zorgo.ai",
	Development = "http://localhost:3000",
}

export const API_BASE_URL =
	process.env.NODE_ENV === "production"
		? Environments.Production
		: Environments.Development;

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
		REQUESTED: 13,
	},
	POS_METHOD_ID: 3,
	/**
	 * Internal QA accounts — their orders are excluded from dashboard order queries.
	 * Matched on dev/QA emails (kcjayd@, clawsorgo@, gmandwee@, aaiden798@, *@zorgo.*),
	 * the "c d" throwaway persona, and known test names (casey donegan, aiden alazo, …).
	 * ponytail: hardcoded snapshot — new test accounts need re-running the query.
	 * Promote to an `is_test` column on `customers` if this list keeps growing.
	 */
	TEST_CUSTOMER_IDS: [
		85, 90, 91, 93, 95, 96, 97, 203, 238, 240, 241, 244, 245, 246, 317, 318, 319, 322,
		579, 580, 658, 1526, 2567, 2573, 2703, 2725, 2737, 2739, 2740, 2741, 2742, 2744,
		2746, 2747, 2749, 2751, 2752, 2753, 2754, 2755, 2767, 2768, 2778, 2779, 2780, 2781,
		2783, 2814, 2816, 2818, 2819, 2820, 2821, 2822, 2823, 2824, 2835, 2836, 2851, 2853,
		2859, 2871, 2882, 2883, 2887, 2888, 2889, 2891, 2892, 2893, 2894, 2895, 2896, 2897,
		2898, 2899, 2900, 2901, 2902, 2903, 2904, 2905, 2907, 2908, 2919, 2921, 2922, 2923,
		2924, 2925, 2926, 2927, 2946, 3017, 3018, 3022, 3024, 3025, 3026, 3027, 3028, 3029,
		3030, 3031, 3082, 3091, 3092, 3093,
	],
	ORDER_TYPE: {
		DINE_IN: 1,
		TAKEOUT: 2,
		DELIVERY: 3
	},
	/** Fallback minutes from placement to due time when no time_requested is set. */
	DEFAULT_PREP_MINUTES: 20,
	/** Delivery orders quote longer to cover drive time. */
	DELIVERY_PREP_MINUTES: 45,
	/** KDS edit highlight duration after a POS modification. */
	MODIFICATION_HIGHLIGHT_MS: 8_000,
	/** POS order realtime: refetch + recycle postgres_changes channel on this cadence. */
	LISTENER_SYNC_INTERVAL_MS: 60_000,
	ORDER_SELECT: `
	*,

	charges (
		*
	),

	locations (name),

	customers
	 (customer_id, first_name, last_name, phone_number, email),

	order_items
	 (
		order_item_id, item_id, quantity, price_at_order, order_id, comments, status, applied_promo_id, discount_amount,
		items (
			item_id, name, price,
			portion_schemes (id, franchise_id, geometry, name, min_divisions, max_divisions),
			base_items (
				base_item_id, category_id, name, per_person,
				categories (category_id, name, is_catering)
			)
		),
		order_item_selected_items (
			order_item_id, rule_id, item_id, quantity, upcharge_price, portion,
			items (
				item_id, name, price,
				base_items (
					base_item_id, category_id, name,
					categories (category_id, name, is_catering)
				),
				item_components (
					servings_per_item,
					component_quantity_behaviors (headcount_threshold, starting_amount, step_size, step_interval, maximum),
					components (id, name, component_type_id, serving_weight, measurement_type, display_unit)
				)
			),
			item_rules (rule_id, group_name)
		),
		order_item_selected_components (
			order_item_id, rule_id, component_id, quantity, upcharge_price, portion,
			components (id, name, component_type_id, serving_weight, measurement_type, display_unit), item_rules (rule_id, group_name)
		),
		order_item_components (
			order_item_id, component_id, quantity_servings, is_base, portion,
			components (id, name, component_type_id, serving_weight, measurement_type, display_unit)
		)
	)
`,
};

/** Franchises still on their legacy site — no zorgo/next /order page for a customer
 *  order link to land on. Customer order links are omitted for them entirely rather
 *  than pointing at zorgotech or their legacy domain's nonexistent /order route.
 *  ponytail: hardcoded snapshot — drop an id here once that franchise migrates. */
export const UNMIGRATED_FRANCHISE_IDS = new Set([1, 2]); // Amigos Street Tacos, Frontera Grill

export const CHARGE_STATUSES = {
	SUCCESS: 1,
	PENDING: 2,
	REFUNDED: 3,
	VOIDED: 4,
	PAYMENT_QUEUED: 5,
	FAILED: 6
}
