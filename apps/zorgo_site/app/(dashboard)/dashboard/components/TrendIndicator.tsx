"use client";

import type { MetricComparison } from "@zorgo/universal/schemas";
import { cn } from "@/lib/utils";

interface TrendIndicatorProps {
	comparison: MetricComparison | null | undefined;
	format?: "currency" | "integer" | "number";
	className?: string;
}

function formatDeltaValue(value: number, format: TrendIndicatorProps["format"]): string {
	if (format === "currency") {
		const abs = Math.abs(value);
		const sign = value >= 0 ? "+" : "-";
		return `${sign}$${(abs / 100).toFixed(2)}`;
	}
	if (format === "integer") {
		const sign = value >= 0 ? "+" : "";
		return `${sign}${Math.round(value)}`;
	}
	const sign = value >= 0 ? "+" : "";
	return `${sign}${value.toFixed(1)}`;
}

export function TrendIndicator({
	comparison,
	format = "number",
	className,
}: TrendIndicatorProps) {
	if (!comparison?.delta) return null;

	const { delta } = comparison;
	const isUp = delta.percent > 0;
	const isDown = delta.percent < 0;
	const isNeutral = delta.percent === 0;

	return (
		<div
			className={cn(
				"flex items-center gap-1 text-xs font-medium",
				isUp && "text-emerald-600 dark:text-emerald-400",
				isDown && "text-rose-600 dark:text-rose-400",
				isNeutral && "text-muted-foreground",
				className
			)}
			aria-label={`vs last period: ${isUp ? "up" : isDown ? "down" : "unchanged"} ${Math.abs(delta.percent).toFixed(1)}%`}
		>
			{isUp && <span aria-hidden>↑</span>}
			{isDown && <span aria-hidden>↓</span>}
			{isNeutral && <span aria-hidden>→</span>}
			<span>
				{Math.abs(delta.percent).toFixed(1)}% ({formatDeltaValue(delta.absolute, format)})
			</span>
		</div>
	);
}
