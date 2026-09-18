// public api being exported
import { usePathname } from "next/navigation";
import { setZorgoBoot, setZorgoPathnameHook } from "@zorgo/universal/hooks/hooks";
import { ensureZorgoStarted } from "./internal/boot";

// mount zustand stores. being that we're mounting at such a high level in
// the package, usage of the package anywhere in the website (even before
// first hook call) will register stores
setZorgoBoot(ensureZorgoStarted);
setZorgoPathnameHook(usePathname);

// provide devs access to form building blocks + hooks
export * from "@zorgo/universal/hooks/hooks"
// Shadows the useHydrateMenu re-exported by the line above: this one also
// captures local_key so menuImageUrl survives MenuStore's live refresh. See
// hooks.ts.
export { useHydrateMenu } from "./hooks"
export * from "@zorgo/universal/components/Form"
// The shared order-status view (ztech, the dev portal and every scaffolded site render
// this one file). It lands in this bundle rather than the components one because it
// lives in @zorgo/universal — which is also why it takes `itemClasses`: a site's
// Tailwind only scans dist/components.mjs, so a class named only inside here never
// reaches that site's CSS.
export * from "@zorgo/universal/components/OrderStatus"
// Same reasoning as OrderStatus above — the itemized receipt also takes itemClasses.
export * from "@zorgo/universal/components/OrderItemized"
// portion helpers are part of the public surface: the components bundle has its
// @zorgo imports rewritten to "@zorgo/next", and anything rendering a cart line
// or receipt needs portionLabel to name a section the same way the picker does.
export * from "@zorgo/universal/utils/portionUtils"
// Weekly-hours math. Exported here because the components bundle rewrites every
// "@zorgo/..." import to this entry (see tsup.config's zorgoToSelfPlugin), so
// OpenStatus resolves locationWindowOn through it at runtime.
export {
	LOCATION_ORDERING_TIMEZONE,
	isLocationClosedByWeeklySchedule,
	locationWindowOn,
	earliestOrderingSlot,
	orderingInstant,
	type LocationWindow,
} from "@zorgo/universal/utils/locationOrderingAvailability"

// A location's open/close (HH:mm) for one calendar date — the DateTime field's
// timeBounds needs this to reject a pickup time outside the day's hours.
export { getLocationHoursForDate } from "@zorgo/universal/utils/locationUtils"

// The receipt a checkout page renders. Exported here (not as a blanket priceUtils
// re-export) because a site only ever needs the itemization — the rest of that
// module is pricing internals the backend owns.
export {
	itemizeOrder,
	type ItemizedAddOn,
	type ItemizedLine,
	type ItemizedOrder,
} from "@zorgo/universal/utils/priceUtils"

// Strips staff attribution and kitchen-only events from an order before it reaches a
// customer-facing page. The order-page bundle (`@zorgo/next/order-page`) already runs
// every order through this; exported here too for a site building its own order page
// against the raw pieces below, the way zestia's currently does.
export { forCustomer } from "@zorgo/universal/utils/orderView"

// types to be exported
export type { Capability } from "../../zorgo/universal/capabilities";
export type { EventRow } from "../../zorgo/universal/log";

// Shapes of lib/generated/featureConfig.ts, which runPrebuild writes. Exported so
// the generated file can annotate itself and a site gets a compile error when the
// config shape moves under it, instead of `undefined` at runtime.
// CateringSiteConfig is the public subset — notification_emails never ships.
export type { FranchiseFeatureConfig } from "../../zorgo/universal/franchiseFeatureConfigs";
import type { FranchiseFeatureConfig } from "../../zorgo/universal/franchiseFeatureConfigs";
export type CateringSiteConfig = Omit<
    FranchiseFeatureConfig<"catering">,
    "notification_emails"
>;
export type CateringBulkDiscount = FranchiseFeatureConfig<"catering_bulk_discount">;
export type FoodTruckConfigValue = FranchiseFeatureConfig<"food_truck">;
export type OrderingSiteConfig = FranchiseFeatureConfig<"ordering">;

export type {
    Category,
    Customer,
    CustomizationOption,
    CustomizationRule,
    DetailedOrder,
    ItemVariant,
    Location,
    MenuItem,
    Order,
    OrderComponent,
    OrderItem,
    Promotion,
    RecommendationRequest,
    RecommendationResult,
    RecommendationStrategy,
    Rule,
    RuleComponent,
    RuleItem,
    RuleSelection,
    Selection,
} from "../../zorgo/universal/interfaces";

export type { Menu } from "../../zorgo/universal/utils/menuUtils";
// The Stripe-init store. Exported here only because the components bundle rewrites
// every "@zorgo/..." import to this entry (tsup.config's zorgoToSelfPlugin), so
// CheckoutForm's "payment form couldn't load" retry resolves .start() through it.
export { PaymentStore } from "@zorgo/universal/store";
