"use client";

import { useMetric, type MetricRequestParams } from "@zorgo";
import { cn } from "@/lib/utils";
import { TrendIndicator } from "./TrendIndicator";

type Aggregate = "sum" | "mean" | "count";
type Format = "currency" | "integer" | "number";

function aggregatePoints(points: { value: number }[], agg: Aggregate): number {
	if (!points?.length) return 0;
	if (agg === "sum") return points.reduce((s, p) => s + p.value, 0);
	if (agg === "mean") {
		const sum = points.reduce((s, p) => s + p.value, 0);
		return sum / points.length;
	}
	return points.length;
}

function formatValue(value: number, format: Format): string {
	if (format === "currency") return `$${(value / 100).toFixed(2)}`;
	if (format === "integer") return Math.round(value).toLocaleString();
	return value.toFixed(1);
}

interface TimeseriesCardProps {
	label: string;
	requestParams: MetricRequestParams | null;
	aggregate: Aggregate;
	format: Format;
	size?: "default" | "large";
	selected?: boolean;
	onClick?: () => void;
	className?: string;
}

export function TimeseriesCard({
	label,
	requestParams,
	aggregate,
	format,
	size = "default",
	selected,
	onClick,
	className,
}: TimeseriesCardProps) {
	const { data, loading, error } = useMetric(requestParams);
	const points = data?.result?.kind === "timeseries" ? data.result.points : [];
	const value = aggregatePoints(points, aggregate);
	const displayValue = formatValue(value, format);

	return (
		<button
			type="button"
			onClick={onClick}
			aria-label={`${label}: ${displayValue}`}
			className={cn(
				"rounded-lg border border-border bg-card text-card-foreground text-left w-full transition-[box-shadow,border-color]",
				"shadow-sm",
				"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
				selected && "ring-2 ring-primary/50 border-primary/60 bg-primary/5",
				onClick &&
					"cursor-pointer hover:border-muted-foreground/25 hover:shadow",
				className,
			)}>
			<div
				className={cn(
					"flex flex-col",
					size === "large" ? "px-4 py-4 sm:px-6 sm:py-5" : "px-4 py-3 sm:px-5 sm:py-4",
				)}>
				{error && (
					<p className="text-sm text-destructive">
						Couldn&apos;t load. Try again or change the date range.
					</p>
				)}
				{loading && !data && (
					<div className="text-sm text-muted-foreground">Loading…</div>
				)}
				{!error && !loading && (
					<>
						<div
							className={cn(
								"font-semibold tracking-tight leading-none text-foreground",
								size === "large" ? "text-3xl sm:text-4xl" : "text-2xl",
							)}>
							{displayValue}
						</div>
						<div className="text-muted-foreground mt-1">{label}</div>
						{data?.comparison && (
							<div className="mt-2">
								<TrendIndicator comparison={data.comparison} format={format} />
							</div>
						)}
					</>
				)}
			</div>
		</button>
	);
}
