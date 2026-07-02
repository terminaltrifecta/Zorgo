export type MetricFormat = "currency" | "integer" | "number";
export type Aggregate = "sum" | "mean" | "count";

export function formatMetricValue(
	value: number,
	format: MetricFormat,
): string {
	if (format === "currency") return `$${(value / 100).toFixed(2)}`;
	if (format === "integer") return Math.round(value).toLocaleString();
	return value.toFixed(1);
}

export function formatCell(
	value: string | number | boolean | null | undefined,
	dataType?: string,
): string {
	if (dataType === "rank_delta") {
		if (value === null || value === undefined) return "new";
		const n = Number(value);
		if (Number.isNaN(n)) return "—";
		if (n > 0) return `↑${n}`;
		if (n < 0) return `↓${Math.abs(n)}`;
		return "→";
	}
	if (value === null || value === undefined) return "—";
	if (dataType === "currency") {
		const n = Number(value);
		return Number.isNaN(n) ? String(value) : `$${(n / 100).toFixed(2)}`;
	}
	if (dataType === "integer" || dataType === "number") {
		const n = Number(value);
		return Number.isNaN(n) ? String(value) : n.toLocaleString();
	}
	return String(value);
}

export function formatDelta(value: number, format: MetricFormat): string {
	if (format === "currency") {
		const abs = Math.abs(value);
		const sign = value >= 0 ? "+" : "-";
		return `${sign}$${(abs / 100).toFixed(2)}`;
	}
	const sign = value >= 0 ? "+" : "";
	if (format === "integer") return `${sign}${Math.round(value)}`;
	return `${sign}${value.toFixed(1)}`;
}

export function aggregatePoints(
	points: { value: number }[],
	agg: Aggregate,
): number {
	if (!points?.length) return 0;
	if (agg === "sum") return points.reduce((s, p) => s + p.value, 0);
	if (agg === "mean") {
		const sum = points.reduce((s, p) => s + p.value, 0);
		return sum / points.length;
	}
	return points.length;
}
