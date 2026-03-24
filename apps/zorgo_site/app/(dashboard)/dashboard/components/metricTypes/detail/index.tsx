"use client";

import type { MetricResponse } from "@zorgo/universal/schemas";
import type { MetricFormat } from "../shared/formatters";
import { TimeseriesDetail } from "./TimeseriesDetail";
import { TableDetail } from "./TableDetail";
import { MultiTimeseriesDetail } from "./MultiTimeseriesDetail";

interface MetricDetailProps {
	data: MetricResponse | null | undefined;
	label: string;
	format?: MetricFormat;
}

export function MetricDetail({
	data,
	label,
	format = "number",
}: MetricDetailProps) {
	if (!data) {
		return (
			<div className="flex min-h-[280px] items-center justify-center text-sm text-muted-foreground">
				Select a metric or adjust filters to see details.
			</div>
		);
	}

	const { result, comparison } = data;

	switch (result.kind) {
		case "timeseries":
			return (
				<TimeseriesDetail
					points={result.points}
					label={label}
					format={format}
					comparison={comparison}
				/>
			);
		case "table":
			return (
				<TableDetail
					columns={result.columns}
					rows={result.rows}
					comparison={comparison}
				/>
			);
		case "multi_timeseries":
			return (
				<MultiTimeseriesDetail
					series={result.series}
					label={label}
					format={format}
					comparison={comparison}
				/>
			);
		default:
			return (
				<div className="flex h-48 items-center justify-center text-muted-foreground">
					Unsupported metric type
				</div>
			);
	}
}
