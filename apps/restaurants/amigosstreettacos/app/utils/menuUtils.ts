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
import { useSelector, useDispatch } from "react-redux";
import { RootState } from "@/lib/store";
import { isAfter, isBefore, isEqual, subMinutes } from "date-fns";
import { setLocations, LocationState } from "@/slices/locationSlice";

export async function initializeMenu(dispatch: Dispatch) {
  try {
    console.log("Attempting to fetch categories with franchise_id=1");
    console.log("Supabase URL:", process.env.NEXT_PUBLIC_SUPABASE_URL);

    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .eq("franchise_id", 1);

    console.log("Categories fetch result:", { data, error });

    if (error) {
      console.error("Categories fetch error details:", error);
      throw new Error(`Failed to fetch menu categories: ${error.message}`);
    } else if (data) {
      console.log("Categories fetched successfully:", data)
      dispatch(setCategories(data));
    } else {
      console.warn("No data returned from categories query");
    }
  } catch (err) {
    console.error("Categories fetch exception:", err);
    throw err;
  }

  // Fetches menu items with rules
  try {
    const { data, error } = await supabase
      .from("base_items")
      .select("base_item_id, name, category_id, items!inner(item_id, price, status_id)")
      .eq("franchise_id", 1);

    if (error || !data) {
      console.log(error)
      throw new Error("Failed to fetch menu items", error);
    } else {
      const menuItems = data.flatMap(baseItem => 
        baseItem.items.map(item => ({
          category_id: baseItem.category_id,
          base_item_id: baseItem.base_item_id,
          item_id: item.item_id,
          name: baseItem.name,
          price: item.price,
          status_id: item.status_id,
          rules: [] // Will be populated below
        }))
      );
      dispatch(setMenuItems(menuItems));
    }
  } catch (err) {
    console.error(err);
    throw new Error("Failed to fetch menu items");
  }

  // Fetches rules for all items
  try {
    console.log("Starting rules fetch...");
    const { data: rulesData, error: rulesError } = await supabase
      .from("item_rules")
      .select(`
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
            id,
            name
          )
        )
      `);

    console.log("Rules fetch completed. Error:", rulesError, "Data length:", rulesData?.length);

    if (rulesError) {
      console.error("Failed to fetch rules - ERROR DETAILS:", JSON.stringify(rulesError, null, 2));
    } else {
      console.log("Rules data fetched successfully:", rulesData);
      
      // Transform rules data
      const rules: Rule[] = rulesData?.map((rule: any) => ({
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
      })) || [];

      console.log("Transformed rules:", rules);
      dispatch(setRules(rules));

      // Update menu items with rules - fetch menu items again and update them
      const { data: menuItemsData } = await supabase
        .from("base_items")
        .select("base_item_id, name, category_id, items!inner(item_id, price, status_id)")
        .eq("franchise_id", 1);

      if (menuItemsData) {
        const updatedMenuItems = menuItemsData.flatMap(baseItem => 
          baseItem.items.map(item => {
            // Find rules that apply to this item based on category_id
            // Rules can be associated with either a specific item_id or a category_id
            const itemRules = rules.filter(rule => 
              (rule.item_id && rule.item_id === item.item_id) || 
              (rule.category_id && rule.category_id === baseItem.category_id)
            );
            
            console.log(`Item ${item.item_id} (${baseItem.name}) in category ${baseItem.category_id} has ${itemRules.length} rules`);
            
            return {
              category_id: baseItem.category_id,
              base_item_id: baseItem.base_item_id,
              item_id: item.item_id,
              name: baseItem.name,
              price: item.price,
              status_id: item.status_id,
              rules: itemRules
            };
          })
        );
        console.log("Updated menu items with rules:", updatedMenuItems);
        dispatch(setMenuItems(updatedMenuItems));
      }
    }
  } catch (err) {
    console.error("Failed to fetch rules:", err);
  }

  // Fetches components
  try {
    const { data: componentsData, error: componentsError } = await supabase
      .from("components")
      .select("*")
      .eq("franchise_id", 1);

    if (componentsError) {
      console.error("Failed to fetch components:", componentsError);
    } else {
      console.log("Components data fetched:", componentsData);
      
      const components: Component[] = componentsData?.map((comp: any) => ({
        component_id: comp.id,
        name: comp.name,
        price_per_serving: comp.price_per_serving || 0,
        serving_weight: comp.serving_weight,
        component_type_id: comp.component_type_id,
      })) || [];

      console.log("Transformed components:", components);
      dispatch(setComponents(components));
    }
  } catch (err) {
    console.error("Failed to fetch components:", err);
  }

  // Fetches locations
  try {
    const { data, error } = await supabase
      .from("locations")
      .select("*")
      .eq("franchise_id", 1);
    if (error || !data) {
      throw new Error("Failed to fetch locations");
    } else {
      console.log("dispatched locations!");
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
      console.log("Dispatched popular items!");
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


export async function calculateCartPrice(
  cart: OrderedItemData[],
  promoCode?: string
): Promise<number> {
  let amount = 0; // Base amount in cents
  try {
    // 1. Fetch item prices
    const itemIds = cart.map((item) => item.item_id);
    const { data: itemsData, error: itemsError } = await supabase
      .from("items")
      .select("item_id, price")
      .in("item_id", itemIds);

    if (itemsError) {
      throw new Error(
        `Supabase error fetching item prices: ${itemsError.message}`
      );
    }
    if (!itemsData || itemsData.length === 0) {
      throw new Error("No items found for the given item IDs");
    }

    // Create a lookup for item prices (assumed to be in dollars)
    const itemPriceMap = new Map(
      itemsData.map((item: any) => [item.item_id, item.price])
    );

    // 2. Calculate the base amount (subtotal) in cents
    for (const item of cart) {
      const price = itemPriceMap.get(item.item_id);
      if (price === undefined) {
        throw new Error(`Price not found for item ID: ${item.item_id}`);
      }
      // Convert dollars to cents and multiply by quantity
      amount += item.quantity * price;

      // Add the components (upcharge_price is in cents)
      for (const component of item.components) {
        const componentPrice = component.upcharge_price || 0;
        amount += component.quantity * componentPrice;
      }
    }

    // 3. Apply promotion if promoCode is provided
    let discount = 0;
    if (promoCode) {
      // Fetch the promotion record from the promotions table
      const { valid, promotion, message } = await validatePromoCode(
        promoCode,
        1
      );

      if (!valid) {
        console.error("Error fetching promotion:", message);
      } else if (promotion) {
        // Validate the promotion's eligibility (date check, etc.)
        if (promotion.promotion_type_id === 1) {
          //percentage
          discount = amount * (promotion.discount_value / 100);
        } else if (promotion.promotion_type_id === 2) {
          //fixed
          discount = promotion.discount_value;
        }
      }
    }

    // 4. Compute the final amount (ensure it never drops below zero)
    const finalAmount = Math.max(amount - discount, 0);
    return finalAmount;
  } catch (err: any) {
    console.error("Error calculating cart price:", err.message);
    throw new Error(`Error in calculateCartPrice: ${err.message}`);
  }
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
