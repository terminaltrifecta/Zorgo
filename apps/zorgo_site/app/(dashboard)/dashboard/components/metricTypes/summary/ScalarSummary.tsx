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
}

export function ScalarSummary({
	value,
	label,
	format = "number",
	unit,
	comparison,
	large,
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
					"font-semibold tracking-tight leading-none text-foreground tabular-nums",
					large ? "text-3xl sm:text-4xl" : "text-2xl",
				)}
			>
				{display}
				{unit && (
					<span className="ml-1 text-muted-foreground/70 text-[0.6em] font-normal">
						{unit}
					</span>
				)}
			</div>
			<div className="text-muted-foreground mt-1">{label}</div>
			{comparison && (
				<div className="mt-2">
					<ComparisonBadge comparison={comparison} format={format} />
				</div>
			)}
		</>
	);
}
