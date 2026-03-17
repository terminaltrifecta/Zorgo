import type { Pool } from "pg";
import type {
	MetricId,
	InteractionsMetricRequest,
} from "@zorgo/universal/schemas";
import type { MetricHandler } from "./queries/types";
import { getSystemErrorsCount } from "./queries/systemErrorsCount";
import { getSystemErrorsList } from "./queries/systemErrorsList";
import { getDeviceHealth } from "./queries/deviceHealth";
import { getRevenue } from "./queries/orders/revenue";
import { getOrderCount } from "./queries/orders/orderCount";
import { getAverageOrderValue } from "./queries/orders/averageOrderValue";
import { getItemsSold } from "./queries/orders/itemsSold";
import { getTopCustomers } from "./queries/orders/topCustomers";

export const metricsDispatcher: Record<MetricId, MetricHandler> = {
	system_errors_count: getSystemErrorsCount,
	system_errors_list: getSystemErrorsList,
	device_health: getDeviceHealth,
	revenue: getRevenue,
	order_count: getOrderCount,
	average_order_value: getAverageOrderValue,
	items_sold: getItemsSold,
	top_customers: getTopCustomers,
};
