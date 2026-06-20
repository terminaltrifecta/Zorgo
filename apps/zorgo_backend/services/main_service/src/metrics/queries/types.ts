import type { Pool } from "pg";
import type {
	InteractionsMetricRequest,
	MetricResponse,
} from "@zorgo/universal/schemas";

export type MetricHandler = (
	params: InteractionsMetricRequest,
	pool: Pool,
) => Promise<MetricResponse>;
