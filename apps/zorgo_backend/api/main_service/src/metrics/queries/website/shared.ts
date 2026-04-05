import type { InteractionsMetricRequest } from "@zorgo/universal/schemas";
import { computePreviousPeriod } from "../shared/comparison";

/**
 * Standard filter params for website interaction queries.
 * Params index: $1=groupSize, $2=franchiseId, $3=locationIds, $4=startDate, $5=endDate
 */
export function websiteBaseParams(params: InteractionsMetricRequest) {
	const locationIds =
		params.locationId?.length ? params.locationId.map(String) : null;
	return {
		groupSize: params.groupSize,
		franchiseId: String(params.franchiseId),
		locationIds,
		startDate: params.startDate,
		endDate: params.endDate,
	};
}

/**
 * SQL fragment for filtering website interactions by franchise and optional locations.
 * Assumes: $2 = franchiseId (text), $3 = locationIds (text[]), $4 = startDate, $5 = endDate
 */
export const websiteWhereClause = `
	i.franchise_id = $2
	AND ($3::text[] IS NULL OR COALESCE(array_length($3::text[], 1), 0) = 0 OR i.location_id::text = ANY($3::text[]))
	AND i.timestamp >= $4::timestamptz
	AND i.timestamp <= $5::timestamptz
`.trim();

/**
 * Like websiteWhereClause but for scalar queries that don't have groupSize ($1).
 * Assumes: $1 = franchiseId (text), $2 = locationIds (text[]), $3 = startDate, $4 = endDate
 */
export const websiteScalarWhere = `
	i.franchise_id = $1
	AND ($2::text[] IS NULL OR COALESCE(array_length($2::text[], 1), 0) = 0 OR i.location_id::text = ANY($2::text[]))
	AND i.timestamp >= $3::timestamptz
	AND i.timestamp <= $4::timestamptz
`.trim();

export function scalarParams(params: InteractionsMetricRequest) {
	const locationIds =
		params.locationId?.length ? params.locationId.map(String) : null;
	return [
		String(params.franchiseId),
		locationIds,
		params.startDate,
		params.endDate,
	];
}

export function timeseriesParams(params: InteractionsMetricRequest) {
	const locationIds =
		params.locationId?.length ? params.locationId.map(String) : null;
	return [
		params.groupSize,
		String(params.franchiseId),
		locationIds,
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
