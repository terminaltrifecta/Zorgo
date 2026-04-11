"use client";

import type { MetricComparison, MetricValue } from "@zorgo/universal/schemas";
import { cn } from "@/lib/utils";
import { formatMetricValue, type MetricFormat } from "../shared/formatters";
import { ComparisonBadge } from "../shared/ComparisonBadge";

interface ScalarSummaryProps {
	value: MetricValue;
	label: string;
	format?: MetricFormat;
	unit?: string;
	comparison?: MetricComparison | null;
	large?: boolean;
	dashboardDark?: boolean;
}

export function ScalarSummary({
	value,
	label,
	format = "number",
	unit,
	comparison,
	large,
	dashboardDark,
}: ScalarSummaryProps) {
	const display = (() => {
		if (value === null || value === undefined) return "—";
		if (typeof value === "boolean") return value ? "Yes" : "No";
		if (typeof value === "number") return formatMetricValue(value, format);
		return String(value);
	})();

	return (
		<>
			<div
				className={cn(
					"font-semibold tracking-tight leading-none tabular-nums",
					dashboardDark ? "text-white" : "text-foreground",
					large ? "text-3xl sm:text-4xl" : "text-2xl",
				)}
			>
				{display}
				{unit && (
					<span
						className={cn(
							"ml-1 text-[0.6em] font-normal",
							dashboardDark ? "text-white/55" : "text-muted-foreground/70",
						)}
					>
						{unit}
					</span>
				)}
			</div>
			<div
				className={cn("mt-1", dashboardDark ? "text-white/70" : "text-muted-foreground")}
			>
				{label}
			</div>
			{comparison && (
				<div className="mt-2">
					<ComparisonBadge
						comparison={comparison}
						format={format}
						dashboardDark={dashboardDark}
					/>
				</div>
			)}
		</>
	);
}
