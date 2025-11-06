import {
	setCategories,
	setHours,
	setMenuItems,
	setComponents,
	setRules,
	setPopularItems,
} from "@/slices/menuSlice";
import { supabase } from "../supabase";

import { Dispatch } from "redux";
import {
	LocationData,
	MenuItemData,
	ComponentSelection,
	OrderedItemData,
	PopularityItem,
	PromotionData,
	Rule,
	Component,
} from "../interfaces";
import { formatInTimeZone } from "date-fns-tz";
import { isAfter, isBefore, isEqual } from "date-fns";
import { setLocations } from "@/slices/locationSlice";

// to whoever reads this i am sorry. we need to move to zustand
// and our modern stores/interfaces

export async function initializeMenu(dispatch: Dispatch) {
	let rules: Rule[] = [];
	//temp local rule variable

	// fetch categories
	try {
		const { data, error } = await supabase.from("categories").select("*");
		if (error) {
			throw new Error("Failed to fetch menu categories");
		} else {
			dispatch(setCategories(data));
		}
	} catch (err) {
		console.error(err);
		throw new Error("Failed to fetch menu categories");
	}
	// fetch rules from supabase
	// for now rules are broken
	try {
		const { data: rulesData, error: rulesError } = await supabase.from(
			"item_rules"
		).select(`
			rule_id,
			category_id,
			item_id,
			group_name,
			min_selection,
			max_selection,
			included_quantity,
			rule_components (
			  component_id,
			  upcharge_price,
			  components (
				name
			  )
			),
		  
			rule_items (
			  item_id,
			  upcharge_price,
			  items (
				name
			  )
			),
			categories (
			  category_id,
			  franchise_id
			))`
		);

		//
		// to do: limit by franchise_id

		if (rulesError) {
			console.error("Failed to fetch rules:", rulesError);
		} else {

			rules = rulesData.map((rule: any) => ({
				rule_id: rule.rule_id,
				group_name: rule.group_name,
				min_selection: rule.min_selection,
				max_selection: rule.max_selection,
				included_quantity: rule.included_quantity,
				item_id: rule.item_id,
				category_id: rule.category_id,
				components: rule.rule_components?.map((rc: any) => ({
					component_id: rc.component_id,
					component_name: rc.components?.name || "",
					upcharge_price: rc.upcharge_price || 0,
				})) || [],
			}));

			dispatch(setRules(rules));

			// Update menu items with rules - fetch menu items again and update them
			const { data: menuItemsData } = await supabase
				.from("base_items")
				.select(
					"base_item_id, name, category_id, items!inner(item_id, price, status_id)"
				)
				.eq("franchise_id", process.env.NEXT_PUBLIC_FRANCHISE_ID!);

			if (menuItemsData) {
			}
		}
	} catch (err) {
		console.error("Failed to fetch rules:", err);
	}


	// fetch items with components; flatten rules
	try {
		const { data, error } = await supabase
			.from("base_items")
			.select(`
				base_item_id,
				name,
				category_id, 

				items!inner(
				item_id, 
				price, 
				status_id,

				item_components (
				item_id,
				component_id,
				components (
				id,
				name
				)

				)
				)
				`

			)
			.eq("franchise_id", 1);

		if (error || !data) {
			throw new Error("Failed to fetch menu items", error);
		} else {

			const menuItems: MenuItemData[] = data.flatMap((baseItem: any) =>
				baseItem.items.map((item: any) => ({
					category_id: baseItem.category_id,
					base_item_id: baseItem.base_item_id,
					item_id: item.item_id,
					name: baseItem.name,
					price: item.price,
					status_id: item.status_id,
					rules: rules.filter(
						(rule) =>
							(rule.item_id && rule.item_id === item.item_id) ||
							(rule.category_id && rule.category_id === baseItem.category_id)
					),
					components: item.item_components.map((component: any) => ({
						component_id: component.component_id,
						name: component.components?.name || "",
					})),
				})) as MenuItemData[]
			);

			dispatch(setMenuItems(menuItems as MenuItemData[]));


		}
	} catch (err) {
		console.error(err);
		throw new Error("Failed to fetch menu items");
	}

	// Fetches locations
	try {
		const { data, error } = await supabase
			.from("locations")
			.select("*")
			.eq("franchise_id", 10);
		if (error || !data) {
			throw new Error("Failed to fetch locations");
		} else {
			dispatch(setLocations(data));
		}
	} catch (err) {
		console.error(err);
		throw new Error("Failed to fetch locations");
	}

	// Fetches popular items

	/*
   try {
	const { data, error } = await supabase
	  .from("metrics_popularity")
	  .select(
		`
			item_id,
			total_quantity,
			items (
			*
			)
		  `
	  )
	  .eq("menu_items.franchise_id", process.env.NEXT_PUBLIC_FRANCHISE_ID!)
	  .order("total_quantity", { ascending: false }) // Order by total_quantity DESC
	  .limit(3); // Limit to 3 rows

	if (error) {
	  throw new Error("Failed to fetch popular items");
	} else {
	  const popularItems = data.map((item: any) => ({
		...item.items,
	  }));

	  dispatch(setPopularItems(popularItems));
	}
  } catch (err) {
	console.error(err);
	throw new Error("Failed to fetch popular items");
  }
  */
}

export async function initializeHours(
	dispatch: Dispatch,
	locations: LocationData[],
	location_id: number | null
) {
	const location = locations.find((loc) => loc.location_id === location_id);
	if (!location) {
		throw new Error("Location not found in Redux store");
	} else {
		const hoursData: LocationData = {
			...location,
			monday_open: location.monday_open,
			monday_close: location.monday_close,
			tuesday_open: location.tuesday_open,
			tuesday_close: location.tuesday_close,
			wednesday_open: location.wednesday_open,
			wednesday_close: location.wednesday_close,
			thursday_open: location.thursday_open,
			thursday_close: location.thursday_close,
			friday_open: location.friday_open,
			friday_close: location.friday_close,
			saturday_open: location.saturday_open,
			saturday_close: location.saturday_close,
			sunday_open: location.sunday_open,
			sunday_close: location.sunday_close,
		};
		dispatch(setHours(hoursData));
	}
}


export function calculateItemPrice(item: any): number {
	// Calculate base item price
	const basePrice = item.price || 0; // if there are no items i guess

	// Add selection upcharges
	const selectionsTotal =
		item.selections?.reduce((ruleSum: any, ruleSelection: any) => {
			return (
				ruleSum +
				ruleSelection.selections.reduce((selSum: any, selection: any) => {
					return selSum + selection.upcharge;
				}, 0)
			);
		}, 0) || 0;

	const itemTotal = (basePrice + selectionsTotal) * item.quantity;

	return itemTotal;
}

export function calculateOrderTotal(order: OrderedItemData[]): number {
	const subtotal = order.reduce(
		(total: number, item: OrderedItemData) => {
			return total + calculateItemPrice(item);
		}, 0);

	return Math.floor(subtotal);
}


export function isClosed(
	time: Date,
	hours: LocationData,
	forceClose: boolean | undefined
): boolean {
	if (forceClose) {
		return true;
	}

	const dayOfWeek = time.getDay(); // 0 (Sunday) to 6 (Saturday)
	const days = [
		"sunday",
		"monday",
		"tuesday",
		"wednesday",
		"thursday",
		"friday",
		"saturday",
	];
	const dayName = days[dayOfWeek];

	const openKey = `${dayName}_open` as keyof LocationData;
	const closeKey = `${dayName}_close` as keyof LocationData;

	const openTimeStr = hours[openKey];
	const closeTimeStr = hours[closeKey];

	// If there's no opening or closing time, the location is closed
	if (!openTimeStr || !closeTimeStr) {
		return true;
	}

	const openTime = new Date(
		2025,
		1,
		1,
		parseInt(openTimeStr.toString().split(":")[0] || "0"),
		parseInt(openTimeStr.toString().split(":")[1] || "0"),
		parseInt(openTimeStr.toString().split(":")[2] || "0")
	);
	const closeTime = new Date(
		2025,
		1,
		1,
		parseInt(closeTimeStr.toString().split(":")[0] || "0"),
		parseInt(closeTimeStr.toString().split(":")[1] || "0"),
		parseInt(closeTimeStr.toString().split(":")[2] || "0")
	);

	// Convert the input 'time' (which is in UTC from new Date()) to EST
	const timeInEst = formatInTimeZone(time, "America/New_York", "HH:mm:ss");
	const dateInEst = new Date(
		2025,
		1,
		1,
		parseInt(timeInEst.toString().split(":")[0] || "0"),
		parseInt(timeInEst.toString().split(":")[1] || "0"),
		parseInt(timeInEst.toString().split(":")[2] || "0")
	);

	// Check if the current time (in EST) is within the open interval [openDateEst, closeDateEst)
	const isAfterOpen =
		isAfter(dateInEst, openTime) || isEqual(dateInEst, openTime);
	const isBeforeClose = isBefore(dateInEst, closeTime);

	return !(isAfterOpen && isBeforeClose);
}

export async function validatePromoCode(
	promoCode: string,
	franchiseId: number,
	locationId?: number,
	itemIds?: number[]
) {
	if (!promoCode) {
		return { valid: false, promotion: undefined };
	}

	const currentDate = new Date().toISOString();

	const { data: promo, error } = await supabase
		.from("promotions")
		.select("*")
		.eq("name", promoCode)
		.eq("franchise_id", franchiseId)
		.lte("start_date", currentDate)
		.gte("end_date", currentDate)
		.order("start_date", { ascending: false })
		.limit(1)
		.single();

	if (error || !promo) {
		return {
			valid: false,
			message: error?.message || "Invalid or expired promo code.",
		};
	}

	// Type assertion to ensure we have the correct shape
	const promotion = promo as PromotionData;

	if (promotion.location_id && promotion.location_id !== locationId) {
		return {
			valid: false,
			message: "This promo code is not valid at this location.",
		};
	}
	if (promotion.item_id && (!itemIds || !itemIds.includes(promotion.item_id))) {
		return {
			valid: false,
			message: "This promo code does not apply to the selected items.",
		};
	}
	if (!promotion.promotion_type_id || promotion.discount_value <= 0) {
		return { valid: false, message: "Invalid promotion details." };
	}

	return {
		valid: true,
		message: "Promo code applied successfully!",
		promotion,
	};
}

export async function getStripeAccountIdForLocation(
	locationId: number
): Promise<string> {
	try {
		const { data: locationData, error: locationError } = await supabase
			.from("locations")
			.select("stripe_account_id")
			.eq("location_id", locationId)
			.single();

		if (locationError) throw locationError;

		if (!locationData || !locationData.stripe_account_id) {
			throw new Error(
				`Stripe account not found for location ID: ${locationId}`
			);
		}

		return locationData.stripe_account_id;
	} catch (err: any) {
		console.error("Error fetching Stripe Account ID:", err.message);
		throw new Error(`Failed to fetch Stripe account ID - ${err.message}`);
	}
}
