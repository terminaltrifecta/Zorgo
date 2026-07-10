import type { MetricHandler } from "../types";
import type { Severity } from "@zorgo/universal/log";

const SEVERITIES: Severity[] = ["debug", "info", "warn", "error"];

function granularity(startMs: number, endMs: number): string {
	const span = endMs - startMs;
	if (span <= 3_600_000) return "minute";
	if (span <= 86_400_000) return "hour";
	return "day";
}

export const getEventHistogram: MetricHandler = async (params, pool) => {
	const startMs = new Date(params.startDate).getTime();
	const endMs = new Date(params.endDate).getTime();
	const gran = granularity(startMs, endMs);

	const locIds = params.locationId?.length ? params.locationId.map(Number) : null;
	const severities = params.severity ?? null;
	const sources = params.source ?? null;
	const deviceId = params.deviceId ? Number(params.deviceId) : null;
	// skip franchise filter when deviceId is set, or when backend is a requested source (backend events have franchise_id = null)
	const franchiseId = deviceId != null || sources?.includes("backend") ? null : (params.franchiseId ?? null);

	const result = await pool.query<{ severity: Severity; bucket: Date; count: number }>(
		`
		SELECT severity,
		       date_trunc($1, created_at) AS bucket,
		       COUNT(*)::int AS count
		FROM events
		WHERE created_at BETWEEN $2 AND $3
		  AND ($4::bigint IS NULL OR franchise_id = $4)
		  AND ($5::bigint[] IS NULL OR location_id = ANY($5))
		  AND ($6::bigint IS NULL OR device_id = $6)
		  AND ($7::text[] IS NULL OR severity = ANY($7))
		  AND ($8::text[] IS NULL OR source = ANY($8))
		GROUP BY 1, 2
		ORDER BY 2 ASC
		`,
		[gran, params.startDate, params.endDate, franchiseId, locIds, deviceId, severities, sources],
	);

	// Build one series per severity, always 4 series so the UI can always stack all bars.
	const bucketMap = new Map<string, Partial<Record<Severity, number>>>();
	for (const row of result.rows) {
		const key = row.bucket.toISOString();
		const entry = bucketMap.get(key) ?? {};
		entry[row.severity] = row.count;
		bucketMap.set(key, entry);
	}

	const series = SEVERITIES.map((sev) => ({
		seriesId: sev,
		label: sev,
		points: Array.from(bucketMap.entries())
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([bucket, counts]) => ({ bucket, value: counts[sev] ?? 0 })),
	}));

	return {
		metricId: "event_histogram",
		meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
		result: { kind: "multi_timeseries", series },
	};
};
