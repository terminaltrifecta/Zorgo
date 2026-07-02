import type { Pool } from "pg";
import type {
	MetricRequest,
	MetricResponse,
} from "@zorgo/universal/schemas";

export type MetricHandler = (
	params: MetricRequest,
	pool: Pool,
) => Promise<MetricResponse>;
