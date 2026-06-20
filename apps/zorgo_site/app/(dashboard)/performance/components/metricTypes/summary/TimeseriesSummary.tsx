"use client";

import type {
	MetricComparison,
	MetricTimeseriesPoint,
} from "@zorgo/universal/schemas";
import {
	aggregatePoints,
	type MetricFormat,
	type Aggregate,
} from "../shared/formatters";
import { ScalarSummary } from "./ScalarSummary";

interface TimeseriesSummaryProps {
	points: MetricTimeseriesPoint[];
	label: string;
	aggregate: Aggregate;
	format: MetricFormat;
	comparison?: MetricComparison | null;
	large?: boolean;
	dashboardDark?: boolean;
}

export function TimeseriesSummary({
	points,
	label,
	aggregate,
	format,
	comparison,
	large,
	dashboardDark,
}: TimeseriesSummaryProps) {
	const value = aggregatePoints(points, aggregate);

	return (
		<ScalarSummary
			value={value}
			label={label}
			format={format}
			comparison={comparison}
			large={large}
			dashboardDark={dashboardDark}
		/>
	);
}
