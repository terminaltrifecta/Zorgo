import type { Pool } from "pg";
import type { MetricId, InteractionsMetricRequest } from "@zorgo/universal/schemas";
import type { MetricHandler } from "./queries/systemErrorsCount";
import { getSystemErrorsCount } from "./queries/systemErrorsCount";

export const metricsDispatcher: Record<MetricId, MetricHandler> = {
	system_errors_count: getSystemErrorsCount,
};
