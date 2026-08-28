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
export * from "@zorgo/universal/components/Form"
// The shared order-status view (ztech, the dev portal and every scaffolded site render
// this one file). It lands in this bundle rather than the components one because it
// lives in @zorgo/universal — which is also why it takes `itemClasses`: a site's
// Tailwind only scans dist/components.mjs, so a class named only inside here never
// reaches that site's CSS.
export * from "@zorgo/universal/components/OrderStatus"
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
	type LocationWindow,
} from "@zorgo/universal/utils/locationOrderingAvailability"

// types to be exported
export type { Capability } from "../../zorgo/universal/capabilities";
export type { EventRow } from "../../zorgo/universal/log";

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