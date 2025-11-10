import { PerformanceTimeseriesDataPoint } from "./utils";
import { supabase } from "../lib/supabase";

export interface Location {
  location_id: number;
  location_name: string;
}

export interface UserFranchiseInfo {
  franchise_id: number;
  franchise_name: string;
  user_locations: Location[];
}

export async function getLocations(
  userId: string
): Promise<Location[] | null> {
  const { data, error } = await supabase
    .schema("staging")
    .from("locations")
    .select("location_id, name")
    .eq("user_id", userId);

  if (error) {
    console.error(error);
  }

  return data?.map((row) => ({
    location_id: row.location_id,
    location_name: (row as any).name,
  })) || null;
}

export async function getPerformanceTimeseries(
  franchiseId: number,
  startDate: string,
  endDate: string,
  interval: string,
  locationId?: number | null
): Promise<PerformanceTimeseriesDataPoint[] | null> {
  const { data, error } = await supabase.rpc("get_performance_timeseries", {
    p_franchise_id: franchiseId,
    p_location_id: locationId || null,
    p_start_date: startDate,
    p_end_date: endDate,
    p_interval: interval,
  });

  if (error) {
    console.error(
      `Error fetching performance data for location ${locationId}:`,
      error.message
    );
    return null;
  }

  return data as PerformanceTimeseriesDataPoint[] | null;
}

export async function getUserFranchiseInfo(userId: string): Promise<UserFranchiseInfo | null> {
  // Allow overriding the userId via environment variable for development / testing scenarios.
  // If NEXT_PUBLIC_OVERRIDE_USER_ID is defined, it will be used instead of the supplied userId.
  const effectiveUserId = process.env.NEXT_PUBLIC_OVERRIDE_USER_ID || userId;

  type LocationWithFranchise = {
    location_id: number;
    location_name: string;
    franchise_id: number;
    franchises: {
      franchise_id: number;
      name: string;
    };
  };

  const { data, error } = await supabase
    .schema("staging")
    .from("locations")
    .select(`
      location_id,
      name,
      franchise_id,
      franchises!inner (
        franchise_id,
        name
      )
    `)
    .eq("user_id", effectiveUserId)
    .returns<LocationWithFranchise[]>();

  if (error) {
    console.error("Error fetching user franchise info:", error);
    return null;
  }

  if (!data || data.length === 0) {
    console.warn("No franchise information found for user:", userId);
    return null;
  }

  const firstLocation = data[0];
  if (!firstLocation) {
    console.error("No location data found for user:", userId);
    return null;
  }
  
  const franchise = firstLocation.franchises;

  const userLocations = data.map(location => ({
    location_id: location.location_id,
    location_name: (location as any).name
  }));

  return {
    franchise_id: franchise.franchise_id,
    franchise_name: franchise.name,
    user_locations: userLocations
  };
}

export async function validateUserLocationAccess(userId: string, locationId: number): Promise<boolean> {
  // Use the same override logic as above so access checks match the effective user.
  const effectiveUserId = process.env.NEXT_PUBLIC_OVERRIDE_USER_ID || userId;

  const { data, error } = await supabase
    .schema("staging")
    .from("locations")
    .select("location_id")
    .eq("user_id", effectiveUserId)
    .eq("location_id", locationId)
    .single();

  if (error || !data) {
    return false;
  }

  return true;
}

// ---------------- Orders -----------------

export async function getOrdersCount(
  locationIds: number[],
  start: string,
  end: string
): Promise<number> {
  const { count, error } = await supabase
    .schema("staging")
    .from("orders")
    .select("order_id", { count: "exact", head: true })
    .in("location_id", locationIds)
    .gte("time_placed", start)
    .lte("time_placed", end);

  if (error) {
    console.error("Error counting orders", error);
    return 0;
  }

  return count || 0;
}

// ---------------- Revenue -----------------

export async function getRevenueSum(
  locationIds: number[],
  start: string,
  end: string
): Promise<number> {
  // Step 1: fetch order_ids that match location/time filters
  const { data: orderRows, error: orderError } = await supabase
    .schema("staging")
    .from("orders")
    .select("order_id")
    .in("location_id", locationIds)
    .gte("time_placed", start)
    .lte("time_placed", end);

  if (orderError) {
    console.error("Error fetching orders for revenue", orderError);
    return 0;
  }

  const orderIds = (orderRows || []).map((row: any) => row.order_id);
  if (orderIds.length === 0) return 0;

  // Step 2: fetch order_items for these orders and sum price_at_order
  const { data: itemRows, error: itemsError } = await supabase
    .schema("staging")
    .from("order_items")
    .select("price_at_order")
    .in("order_id", orderIds);

  if (itemsError) {
    console.error("Error fetching order items for revenue", itemsError);
    return 0;
  }

  const totalCents = (itemRows || []).reduce(
    (sum: number, row: any) => sum + (row.price_at_order || 0),
    0
  );

  return totalCents; // return in cents
}

export async function getRevenueSeries(
  locationIds: number[],
  timeRange: "weekly" | "monthly" | "yearly"
): Promise<{ name: string; value: number; value2: number }[]> {
  const dayjs = (await import("dayjs")).default;
  const series: { name: string; value: number; value2: number }[] = [];

  const now = dayjs();

  if (timeRange === "weekly") {
    const labels: string[] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    for (let i = 0; i < 7; i++) {
      const start = now.startOf("week").add(i, "day");
      const end = start.endOf("day");
      let value = 0;
      value = await getRevenueSum(locationIds, start.toISOString(), end.toISOString());
      series.push({ name: labels[i]!, value, value2: Math.round(value * 0.3) });
    }
  } else if (timeRange === "monthly") {
    const labels: string[] = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    for (let m = 0; m < 12; m++) {
      const start = now.startOf("year").add(m, "month");
      const end = start.endOf("month");
      const value = await getRevenueSum(locationIds, start.toISOString(), end.toISOString());
      series.push({ name: labels[m]!, value, value2: Math.round(value * 0.3) });
    }
  } else {
    // yearly - last 5 years
    const currentYear = now.year();
    for (let y = currentYear - 4; y <= currentYear; y++) {
      const start = dayjs(`${y}-01-01`).startOf("year");
      const end = start.endOf("year");
      const value = await getRevenueSum(locationIds, start.toISOString(), end.toISOString());
      series.push({ name: String(y), value, value2: Math.round(value * 0.3) });
    }
  }

  return series;
}
