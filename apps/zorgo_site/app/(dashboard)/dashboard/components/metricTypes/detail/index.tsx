"use client";

import { cn } from "@/lib/utils";
import type { MetricResponse } from "@zorgo/universal/schemas";
import type { MetricFormat } from "../shared/formatters";
import { TimeseriesDetail } from "./TimeseriesDetail";
import { TableDetail } from "./TableDetail";
import { MultiTimeseriesDetail } from "./MultiTimeseriesDetail";

interface MetricDetailProps {
	data: MetricResponse | null | undefined;
	label: string;
	format?: MetricFormat;
	dashboardDark?: boolean;
}

export function MetricDetail({
	data,
	label,
	format = "number",
	dashboardDark,
}: MetricDetailProps) {
	if (!data) {
		return (
			<div
				className={cn(
					"flex min-h-[280px] items-center justify-center text-sm",
					dashboardDark ? "text-white/65" : "text-muted-foreground",
				)}
			>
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
					dashboardDark={dashboardDark}
				/>
			);
		case "table":
			return (
				<TableDetail
					columns={result.columns}
					rows={result.rows}
					comparison={comparison}
					dashboardDark={dashboardDark}
				/>
			);
		case "multi_timeseries":
			return (
				<MultiTimeseriesDetail
					series={result.series}
					label={label}
					format={format}
					comparison={comparison}
					dashboardDark={dashboardDark}
				/>
			);
		default:
			return (
				<div
					className={cn(
						"flex h-48 items-center justify-center",
						dashboardDark ? "text-white/65" : "text-muted-foreground",
					)}
				>
					Unsupported metric type
				</div>
			);
	}
}
