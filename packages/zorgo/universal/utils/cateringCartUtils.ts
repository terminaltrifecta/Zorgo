import type {
	Category,
	Location,
	LocationClosure,
	MenuItem,
	Order,
	OrderItem,
} from "../interfaces";
import { calculateItemPrice } from "./priceUtils";
import { isLocationOrderingBlockedAt } from "./locationOrderingAvailability";

/** Matches `order_types.order_type_id` in Supabase. */
export const ORDER_TYPE_TAKEOUT = 2;
export const ORDER_TYPE_DELIVERY = 3;

/** Same threshold as backend `orderTimeRequestedToDbTimestamptz` for scheduled pickup. */
export const SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS = 1_000_000_000;

export type CateringPreflightMode = "pickup" | "delivery";

function pad2(n: number) {
	return String(n).padStart(2, "0");
}

export function formatDatetimeLocalValue(d: Date): string {
	return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * Default suggested catering time: minimum_notice_hours + 30 minutes from now.
 * Falls back to 30 minutes when minimumNoticeHours is null or zero.
 */
export function defaultScheduledDatetimeLocal(
	minimumNoticeHours?: number | null,
): string {
	const d = new Date();
	const noticeMs =
		minimumNoticeHours != null && minimumNoticeHours > 0
			? minimumNoticeHours * 3600000
			: 0;
	const bufferMs = 30 * 60 * 1000;
	d.setTime(d.getTime() + noticeMs + bufferMs);
	d.setSeconds(0, 0);
	return formatDatetimeLocalValue(d);
}

/** Earliest value allowed for `<input type="datetime-local" min="…">` given notice rules. */
export function minScheduledDatetimeLocalForNotice(
	minimumNoticeHours?: number | null,
	referenceDate: Date = new Date(),
): string {
	if (minimumNoticeHours == null || minimumNoticeHours <= 0) {
		return formatDatetimeLocalValue(referenceDate);
	}
	const d = new Date(referenceDate.getTime() + minimumNoticeHours * 3600000);
	return formatDatetimeLocalValue(d);
}

/** Whether the order’s scheduled time meets franchise minimum notice (when configured). */
export function timeMeetsMinimumNotice(
	timeRequestedUnix: number | null | undefined,
	minimumNoticeHours: number | null | undefined,
): boolean {
	if (minimumNoticeHours == null || minimumNoticeHours <= 0) return true;
	if (
		timeRequestedUnix == null ||
		timeRequestedUnix < SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS
	) {
		return false;
	}
	const atMs = timeRequestedUnix * 1000;
	const earliestMs = Date.now() + minimumNoticeHours * 3600000;
	return atMs >= earliestMs;
}

export function scheduledInputToUnixSeconds(value: string): number {
	return Math.floor(new Date(value).getTime() / 1000);
}

export type CateringPreflightFieldsState = {
	mode: CateringPreflightMode;
	pickupLocationId: number;
	datetimeLocal: string;
	deliveryAddress: string;
};

/**
 * Derive UI state for catering pickup/delivery + scheduled time from the working order.
 */
export function prefillCateringFieldsFromOrder(
	order: Order,
	locations: Location[],
	options?: { minimumNoticeHours?: number | null },
): CateringPreflightFieldsState {
	const hubId = locations[0]?.location_id ?? 0;
	const isDelivery = order.type_id === ORDER_TYPE_DELIVERY;
	const mode: CateringPreflightMode = isDelivery ? "delivery" : "pickup";

	let pickupLocationId = hubId;
	if (
		order.location_id > 0 &&
		locations.some((l) => l.location_id === order.location_id)
	) {
		pickupLocationId = order.location_id;
	}

	let datetimeLocal = defaultScheduledDatetimeLocal(options?.minimumNoticeHours);
	if (
		order.time_requested != null &&
		order.time_requested >= SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS
	) {
		datetimeLocal = formatDatetimeLocalValue(new Date(order.time_requested * 1000));
	}

	return {
		mode,
		pickupLocationId,
		datetimeLocal,
		deliveryAddress: order.delivery_address ?? "",
	};
}

export type CateringPreflightApplyInput = {
	type_id: number;
	location_id: number;
	time_requested: number;
	delivery_address?: string;
};

/**
 * Validates catering pickup/delivery + scheduled datetime (same rules as the preflight modal).
 */
export function validateCateringPreflight(
	params: {
		mode: CateringPreflightMode;
		datetimeLocal: string;
		deliveryAddress: string;
		pickupLocationId: number;
		hubLocationId: number;
		locations: Location[];
		closures: LocationClosure[];
		/** Franchise catering minimum advance booking (hours). Omit or ≤0 to skip. */
		minimumNoticeHours?: number | null;
	},
):
	| { ok: true; at: Date; unix: number; applyInput: CateringPreflightApplyInput }
	| { ok: false; error: string; invalidateStoredSchedule?: boolean } {
	const {
		mode,
		datetimeLocal,
		deliveryAddress,
		pickupLocationId,
		hubLocationId,
		locations,
		closures,
		minimumNoticeHours,
	} = params;

	const at = new Date(datetimeLocal);
	if (at.getTime() < Date.now()) {
		return {
			ok: false,
			error: "Please choose a future date and time.",
			invalidateStoredSchedule: true,
		};
	}

	const notice = minimumNoticeHours;
	if (notice != null && notice > 0) {
		const earliestAllowed = Date.now() + notice * 3600000;
		if (at.getTime() < earliestAllowed) {
			return {
				ok: false,
				error: `Please choose a time at least ${notice} hour${notice === 1 ? "" : "s"} from now.`,
				invalidateStoredSchedule: true,
			};
		}
	}

	const unix = scheduledInputToUnixSeconds(datetimeLocal);
	if (!Number.isFinite(unix) || unix < SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS) {
		return {
			ok: false,
			error: "Please choose a date and time for your order.",
			invalidateStoredSchedule: true,
		};
	}

	if (mode === "pickup") {
		if (!pickupLocationId || !locations.some((l) => l.location_id === pickupLocationId)) {
			return { ok: false, error: "Please select a pickup location." };
		}
		const pickupLoc = locations.find((l) => l.location_id === pickupLocationId)!;
		if (isLocationOrderingBlockedAt(at, pickupLoc, closures, { kind: "catering" })) {
			return {
				ok: false,
				error:
					"That pickup time is not available (outside hours, closure day, or restaurant temporarily closed).",
				invalidateStoredSchedule: true,
			};
		}
		return {
			ok: true,
			at,
			unix,
			applyInput: {
				type_id: ORDER_TYPE_TAKEOUT,
				location_id: pickupLocationId,
				time_requested: unix,
			},
		};
	}

	const line = deliveryAddress.trim();
	if (!line) {
		return { ok: false, error: "Please enter a delivery address." };
	}
	if (!hubLocationId) {
		return { ok: false, error: "No restaurant locations are available for delivery." };
	}
	const hubLoc = locations.find((l) => l.location_id === hubLocationId)!;
	if (isLocationOrderingBlockedAt(at, hubLoc, closures, { kind: "catering" })) {
		return {
			ok: false,
			error:
				"That delivery time is not available (outside hours, closure day, or restaurant temporarily closed).",
			invalidateStoredSchedule: true,
		};
	}
	return {
		ok: true,
		at,
		unix,
		applyInput: {
			type_id: ORDER_TYPE_DELIVERY,
			location_id: hubLocationId,
			time_requested: unix,
			delivery_address: line,
		},
	};
}

/**
 * Returns whether the cart order has catering fulfillment details filled
 * (pickup store + scheduled time, or delivery address + hub location + scheduled time).
 */
export function isCateringFulfillmentComplete(
	order: Order,
	franchiseLocationIds: number[],
	minimumNoticeHours?: number | null,
): boolean {
	const scheduled =
		order.time_requested != null &&
		order.time_requested >= SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS;

	const locationOk =
		order.location_id > 0 &&
		(franchiseLocationIds.length === 0
			? true
			: franchiseLocationIds.includes(order.location_id));

	if (
		!scheduled ||
		!locationOk ||
		!timeMeetsMinimumNotice(order.time_requested, minimumNoticeHours)
	)
		return false;

	if (order.type_id === ORDER_TYPE_TAKEOUT) {
		return true;
	}

	if (order.type_id === ORDER_TYPE_DELIVERY) {
		return Boolean(order.delivery_address?.trim());
	}

	return false;
}

export function resolveMenuItemForOrderItem(
	orderItem: OrderItem,
	menuItems: readonly MenuItem[],
): MenuItem | undefined {
	for (const menuItem of menuItems) {
		if (menuItem.variants?.some((v) => v.item_id === orderItem.item_id)) {
			return menuItem;
		}
	}
	return undefined;
}

export function cateringCategoryIdSet(categories: readonly Category[]): Set<number> {
	return new Set(
		categories.filter((c) => c.is_catering).map((c) => c.category_id),
	);
}

export function isCateringOrderLine(
	item: OrderItem,
	cateringCategoryIds: Set<number>,
	menuItems: readonly MenuItem[],
): boolean {
	if (item.is_catering === true) return true;
	if (item.category_id != null && cateringCategoryIds.has(item.category_id)) return true;
	const menuItem = resolveMenuItemForOrderItem(item, menuItems);
	return menuItem != null && cateringCategoryIds.has(menuItem.category_id);
}

/**
 * Catering-only subtotal (cents) and headcount (sum of catering line quantities) for franchise minimum checks.
 */
export function getCateringCheckoutEligibility(params: {
	items: readonly OrderItem[];
	menuItems: readonly MenuItem[];
	categories: readonly Category[];
	minimumPeople: number | null | undefined;
	minimumPriceCents: number | null | undefined;
}): {
	hasCateringInCart: boolean;
	cateringHeadcount: number;
	cateringSubtotalCents: number;
	peopleOk: boolean;
	priceOk: boolean;
	peopleMessage: string | null;
	priceMessage: string | null;
} {
	const cateringCategoryIds = cateringCategoryIdSet(params.categories);
	let cateringHeadcount = 0;
	let cateringSubtotalCents = 0;
	let hasCateringInCart = false;

	for (const item of params.items) {
		if (!isCateringOrderLine(item, cateringCategoryIds, params.menuItems)) continue;
		hasCateringInCart = true;
		cateringSubtotalCents += calculateItemPrice(item);
		// Headcount minimum uses total quantity of catering lines (guest / portion units).
		cateringHeadcount += item.quantity;
	}

	const minPeople = params.minimumPeople ?? null;
	const minPrice = params.minimumPriceCents ?? null;

	const peopleOk =
		!hasCateringInCart ||
		minPeople == null ||
		minPeople <= 0 ||
		cateringHeadcount >= minPeople;

	const priceOk =
		!hasCateringInCart ||
		minPrice == null ||
		minPrice <= 0 ||
		cateringSubtotalCents >= minPrice;

	const peopleMessage =
		hasCateringInCart && !peopleOk && minPeople != null && minPeople > 0
			? `Catering orders require at least ${minPeople} people (total quantity of catering items).`
			: null;

	const priceMessage =
		hasCateringInCart && !priceOk && minPrice != null && minPrice > 0
			? `Catering orders require a minimum purchase of $${(minPrice / 100).toFixed(2)}.`
			: null;

	return {
		hasCateringInCart,
		cateringHeadcount,
		cateringSubtotalCents,
		peopleOk,
		priceOk,
		peopleMessage,
		priceMessage,
	};
}
