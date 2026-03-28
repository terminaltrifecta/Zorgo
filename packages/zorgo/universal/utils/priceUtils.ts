import { SupabaseClient } from "@supabase/supabase-js";
import { Charge, Order, OrderItem, Promotion } from "../interfaces";
import { supabase } from "./supabase";

export function calculateOrderTotal(order: Order) {
	const subtotal = order.items.reduce((total, item) => {
		// Calculate base item price
		const basePrice = item.price;

		// Add selection upcharges
		const selectionsTotal =
			item.selections?.reduce((ruleSum, ruleSelection) => {
				return (
					ruleSum +
					ruleSelection.selections.reduce((selSum, selection) => {
						return selSum + selection.upcharge;
					}, 0)
				);
			}, 0) || 0;

		const itemTotal = ((basePrice || 0) + selectionsTotal) * item.quantity;

		console.log(
			`Item ${item.item_id}: base=${basePrice}, selections=${selectionsTotal}, total=${itemTotal}`,
		);

		return total + itemTotal;
	}, 0);

	return Math.floor(subtotal) as number;
}

export function calculateItemPrice(item: OrderItem): number {
	// Calculate base item price
	const basePrice = item.price || 0; // if there are no items i guess

	// Add selection upcharges
	const selectionsTotal =
		item.selections?.reduce((ruleSum, ruleSelection) => {
			return (
				ruleSum +
				ruleSelection.selections.reduce((selSum, selection) => {
					return selSum + selection.upcharge;
				}, 0)
			);
		}, 0) || 0;

	const itemTotal = (basePrice + selectionsTotal) * item.quantity;

	return itemTotal;
}

// Aggregates multiple charges into a single "main" charge by summing numeric fields.
export function aggergateCharges(charges: Charge[]): Charge {
	const safeCharges = Array.isArray(charges) ? charges : [];

	return safeCharges.reduce<Charge>(
		(acc, charge) => {
			return {
				subtotal: acc.subtotal + charge.subtotal,
				tax: acc.tax + charge.tax,
				tip: (acc.tip || 0) + (charge.tip || 0),
				discount: (acc.discount || 0) + (charge.discount || 0),
				service_fee: (acc.service_fee || 0) + (charge.service_fee || 0),
				total: acc.total + charge.total,
			};
		},
		{
			subtotal: 0,
			tax: 0,
			tip: 0,
			discount: 0,
			service_fee: 0,
			total: 0,
		},
	);
}

/**
 * Validates if a promotion is active based on its schedule details
 * @param promo The promotion to validate
 * @param now The current date/time (defaults to now)
 * @returns true if the promotion is currently active based on schedule, false otherwise
 */
export function isPromotionScheduleActive(
	promo: Promotion,
	now: Date = new Date(),
): boolean {
	const schedule = promo.schedule_details_json;

	// If no schedule details, promotion is always active (schedule-wise)
	if (!schedule) {
		return true;
	}

	// Validate day of week for weekly interval
	if (
		schedule.interval === "weekly" &&
		schedule.days &&
		schedule.days.length > 0
	) {
		const currentDay = now.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
		if (!schedule.days.includes(currentDay)) {
			console.log(
				`Promo ${promo.id} rejected: Day ${currentDay} not in allowed days [${schedule.days}]`,
			);
			return false;
		}
	}

	// Validate time window (applies to all interval types)
	if (schedule.start_time || schedule.end_time) {
		const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

		// If start_time is specified, current time must be >= start_time
		if (schedule.start_time && currentTime < schedule.start_time) {
			console.log(
				`Promo ${promo.id} rejected: Time ${currentTime} < Start ${schedule.start_time}`,
			);
			return false;
		}

		// If end_time is specified, current time must be < end_time
		if (schedule.end_time && currentTime >= schedule.end_time) {
			console.log(
				`Promo ${promo.id} rejected: Time ${currentTime} >= End ${schedule.end_time}`,
			);
			return false;
		}
	}

	return true;
}

export function calculatePromoDiscount(
	promo: Promotion,
	amount: number,
	locationId?: number,
): number {
	const now = new Date();

	// Validate dates
	if (promo.start_date) {
		const start = new Date(promo.start_date);
		if (start > now) {
			console.log(`Promo ${promo.id} rejected: Not started yet`);
			return 0;
		}
	}
	if (promo.end_date) {
		const end = new Date(promo.end_date);
		if (end < now) {
			console.log(`Promo ${promo.id} rejected: Expired`);
			return 0;
		}
	}

	// Validate location
	if (promo.location_id && promo.location_id !== locationId) {
		console.log(
			`Promo ${promo.id} rejected: Location mismatch (${promo.location_id} vs ${locationId})`,
		);
		return 0;
	}

	// Validate schedule (day of week and time window)
	if (!isPromotionScheduleActive(promo, now)) {
		// Log is already in isPromotionScheduleActive
		return 0;
	}

	// Validate minimum purchase
	// min_purchase_amount is stored in cents in the database
	if (promo.min_purchase_amount && amount < promo.min_purchase_amount) {
		console.log(
			`Promo ${promo.id} rejected: Amount ${amount} < Min ${promo.min_purchase_amount}`,
		);
		return 0;
	}

	// Calculate discount
	let discount = 0;
	if (promo.promotion_type_id === 1) {
		// Percentage: discount_value is a percentage (e.g., 15 = 15%)
		discount = Math.floor(amount * (promo.discount_value / 100));
	} else if (promo.promotion_type_id === 2) {
		// Fixed: discount_value is stored in cents in the database
		discount = promo.discount_value;
		if (discount > amount) discount = amount;
	}

	return discount;
}

export async function getPromoDiscount(
	amount: number,
	order: Order,
): Promise<{ promo?: Promotion; discount: number }> {
	console.log("NEW VERSIONNNNN 3")
	// 1. Get franchise_id from location_id
	const { data: locationData, error: locationError } = await supabase
		.from("locations")
		.select("franchise_id")
		.eq("location_id", order.location_id)
		.single();

	if (locationError || !locationData) {
		console.error("Error fetching franchise_id for location:", locationError);
		return { discount: 0 };
	}

	console.log("locationData", JSON.stringify(locationData, null, 2));
	const franchiseId = locationData.franchise_id;

	// 2. Collect all promotion candidates
	const candidates: Promotion[] = [];


	console.log("there exists a promo code", order.promo_code);
	const { data: manualPromo, error: manualError } = await supabase
		.from("promotions")
		.select("*")
		.eq("promo_code", order.promo_code)
		.eq("franchise_id", franchiseId)
		.eq("is_active", true)
		.single();

	if (!manualError && manualPromo) {
		console.log("manualPromo", JSON.stringify(manualPromo, null, 2));
		candidates.push(manualPromo as Promotion);
	}


	// 2b. Fetch automatic promotions
	const { data: autoPromos, error: autoError } = await supabase
		.from("promotions")
		.select("*")
		.eq("is_active", true)
		.eq("franchise_id", franchiseId)
		.eq("is_automatic", true);

	if (!autoError && autoPromos) {
		console.log("autoPromos", JSON.stringify(autoPromos, null, 2));
		const nowDate = new Date();

		// Filter automatic promotions (date validity and location matching)
		const filteredAutoPromos = autoPromos?.filter((promo: any) => {
			// Check date validity
			console.log(
				"checking date validity. start date",
				promo.start_date,
				"end date",
				promo.end_date,
			);
			if (promo.start_date) {
				const startDate = new Date(promo.start_date);
				if (startDate > nowDate) return false;
				console.log("start date is in the future");
			}
			if (promo.end_date) {
				const endDate = new Date(promo.end_date);
				if (endDate < nowDate) return false;
				console.log("end date is in the past");
			}

			// Check location (global (null) or matching)
			if (
				promo.location_id !== null &&
				promo.location_id !== order.location_id
			) {
				console.log("location mismatch");
				return false;
			}

			console.log("all checks passed");
			return true;
		});

		candidates.push(...(filteredAutoPromos as Promotion[]));
		console.log("candidates", JSON.stringify(candidates, null, 2));
	}

	console.log("autoPromos result:", autoPromos, "error:", autoError);

	// 3. Evaluate all candidates and find the best discount
	let bestPromo: Promotion | undefined;
	let bestDiscount = 0;

	console.log("best promo", bestPromo)

	for (const promo of candidates) {
		console.log("for loop promo", JSON.stringify(promo, null, 2));
		const discount = calculatePromoDiscount(promo, amount, order.location_id);
		console.log("discount", discount);
		if (discount > bestDiscount) {
			bestDiscount = discount;
			bestPromo = promo;
		}
	}

	return {
		promo: bestPromo,
		discount: bestDiscount,
	};
}

/**
 * Active automatic promotions for a location (schedule + dates + location scope).
 * Used for empty-cart promo messaging; does not evaluate cart subtotal / min purchase.
 */
export async function getAutomaticPromoTeasersForLocation(
	locationId: number,
): Promise<Promotion[]> {
	const { data: locationData, error: locationError } = await supabase
		.from("locations")
		.select("franchise_id")
		.eq("location_id", locationId)
		.single();

	if (locationError || !locationData?.franchise_id) {
		return [];
	}

	const franchiseId = locationData.franchise_id;
	const { data: autoPromos, error: autoError } = await supabase
		.from("promotions")
		.select("*")
		.eq("is_active", true)
		.eq("franchise_id", franchiseId)
		.eq("is_automatic", true);

	if (autoError || !autoPromos?.length) {
		return [];
	}

	const nowDate = new Date();
	return (autoPromos as Promotion[]).filter((promo) => {
		if (promo.start_date && new Date(promo.start_date) > nowDate) return false;
		if (promo.end_date && new Date(promo.end_date) < nowDate) return false;
		if (
			promo.location_id != null &&
			promo.location_id !== locationId
		) {
			return false;
		}
		return isPromotionScheduleActive(promo, nowDate);
	});
}

export function getPromotionDescription(promo: Promotion): string {
	let description = "";

	if (promo.promotion_type_id === 1) {
		// Percentage
		description = `${promo.discount_value}% off`;
	} else if (promo.promotion_type_id === 2) {
		// Fixed amount
		const dollars = (promo.discount_value / 100).toFixed(2);
		// Remove .00 if present
		const formattedDollars = dollars.endsWith(".00")
			? dollars.slice(0, -3)
			: dollars;
		description = `$${formattedDollars} off`;
	}

	if (promo.min_purchase_amount && promo.min_purchase_amount > 0) {
		const minDollars = (promo.min_purchase_amount / 100).toFixed(2);
		const formattedMin = minDollars.endsWith(".00")
			? minDollars.slice(0, -3)
			: minDollars;
		description += ` on orders above $${formattedMin}`;
	}

	// Add schedule details
	if (promo.schedule_details_json) {
		const { days, start_time, end_time, interval } =
			promo.schedule_details_json;
		const parts: string[] = [];

		if (interval === "weekly" && days && days.length > 0) {
			const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
			// Check for ranges or lists? valid days are 0-6
			const validDays = days.filter((d) => d >= 0 && d <= 6).sort();
			if (validDays.length === 7) {
				parts.push("Daily");
			} else if (validDays.length > 0) {
				parts.push(validDays.map((d) => dayNames[d]).join(", "));
			}
		}

		if (start_time && end_time) {
			// Convert 24h to 12h
			const formatTime = (t: string) => {
				const timeParts = t.split(":").map(Number);
				const h = timeParts[0] ?? 0;
				const m = timeParts[1] ?? 0;
				const ampm = h >= 12 ? "PM" : "AM";
				const h12 = h % 12 || 12;
				return `${h12}:${m.toString().padStart(2, "0")} ${ampm}`;
			};
			parts.push(`${formatTime(start_time)} - ${formatTime(end_time)}`);
		} else if (start_time) {
			const timeParts = start_time.split(":").map(Number);
			const h = timeParts[0] ?? 0;
			const m = timeParts[1] ?? 0;
			const ampm = h >= 12 ? "PM" : "AM";
			const h12 = h % 12 || 12;
			parts.push(`after ${h12}:${m.toString().padStart(2, "0")} ${ampm}`);
		}

		if (parts.length > 0) {
			description += ` (${parts.join(" ")})`;
		}
	}

	return description;
}
