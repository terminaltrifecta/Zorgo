import type { MetricComparison } from "@zorgo/universal/schemas";

/**
 * Computes the previous period of equal length, ending exactly at startDate (exclusive).
 * Use prevStart/prevEnd with `>= prevStart AND < prevEnd` to avoid overlap with current period.
 */
export function computePreviousPeriod(
	startDate: string,
	endDate: string,
): { prevStart: string; prevEnd: string } {
	const start = new Date(startDate).getTime();
	const end = new Date(endDate).getTime();
	const periodLength = end - start;
	const prevEnd = start;
	const prevStart = start - periodLength;
	return {
		prevStart: new Date(prevStart).toISOString(),
		prevEnd: new Date(prevEnd).toISOString(),
	};
}

/**
 * Builds a MetricComparison from current and previous period aggregates.
 * If previous is 0: percent is 100 when current > 0, else 0.
 */
export function buildComparison(
	current: number,
	previous: number,
): MetricComparison {
	const absolute = current - previous;
	let percent: number;
	if (previous === 0) {
		percent = current > 0 ? 100 : 0;
	} else {
		percent = ((current - previous) / previous) * 100;
	}
	return {
		mode: "previous_period",
		previous: { value: previous },
		delta: { absolute, percent },
	};
}
