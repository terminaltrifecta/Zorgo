import type { InteractionsMetricRequest } from "@zorgo/universal/schemas";
import { computePreviousPeriod } from "../shared/comparison";

/**
 * Standard filter params for website interaction queries (franchise-wide only).
 * Website rows typically have location_id NULL; dashboard location filter must not exclude them.
 */
export function websiteBaseParams(params: InteractionsMetricRequest) {
	return {
		groupSize: params.groupSize,
		franchiseId: String(params.franchiseId),
		startDate: params.startDate,
		endDate: params.endDate,
	};
}

/**
 * SQL fragment: franchise + date range. Timeseries: $1=groupSize, $2=franchiseId, $3=start, $4=end
 */
export const websiteWhereClause = `
	i.franchise_id = $2
	AND i.timestamp >= $3::timestamptz
	AND i.timestamp <= $4::timestamptz
`.trim();

/**
 * Scalar / non-bucket queries: $1=franchiseId, $2=start, $3=end
 */
export const websiteScalarWhere = `
	i.franchise_id = $1
	AND i.timestamp >= $2::timestamptz
	AND i.timestamp <= $3::timestamptz
`.trim();

export function scalarParams(params: InteractionsMetricRequest) {
	return [String(params.franchiseId), params.startDate, params.endDate];
}

export function timeseriesParams(params: InteractionsMetricRequest) {
	return [
		params.groupSize,
		String(params.franchiseId),
		params.startDate,
		params.endDate,
	];
}

export function previousPeriodParams(params: InteractionsMetricRequest) {
	const { prevStart, prevEnd } = computePreviousPeriod(
		params.startDate,
		params.endDate,
	);
	return { prevStart, prevEnd };
}
