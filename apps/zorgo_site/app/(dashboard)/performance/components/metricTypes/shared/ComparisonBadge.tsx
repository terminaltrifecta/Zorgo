"use client";

import type { MetricComparison } from "@zorgo/universal/schemas";
import { ArrowUp, ArrowDown, ArrowRight } from "iconoir-react";
import { cn } from "@/lib/utils";
import { formatDelta, type MetricFormat } from "./formatters";

interface ComparisonBadgeProps {
	comparison: MetricComparison | null | undefined;
	format?: MetricFormat;
	className?: string;
	/** Overview dashboard on dark shell (developer-style). */
	dashboardDark?: boolean;
}

export function ComparisonBadge({
	comparison,
	format = "number",
	className,
	dashboardDark,
}: ComparisonBadgeProps) {
	if (!comparison?.delta) return null;

	const { delta } = comparison;
	const isUp = delta.percent > 0;
	const isDown = delta.percent < 0;

	return (
		<div
			className={cn(
				"flex items-center gap-1 text-xs font-medium",
				isUp && "text-emerald-600 dark:text-emerald-400",
				isDown && "text-rose-600 dark:text-rose-400",
				!isUp &&
					!isDown &&
					(dashboardDark ? "text-white/60" : "text-muted-foreground"),
				className,
			)}
			aria-label={`vs last period: ${isUp ? "up" : isDown ? "down" : "unchanged"} ${Math.abs(delta.percent).toFixed(1)}%`}
		>
			{isUp && <ArrowUp className="h-3 w-3" aria-hidden />}
			{isDown && <ArrowDown className="h-3 w-3" aria-hidden />}
			{!isUp && !isDown && <ArrowRight className="h-3 w-3" aria-hidden />}
			<span>
				{Math.abs(delta.percent).toFixed(1)}% (
				{formatDelta(delta.absolute, format)})
			</span>
		</div>
	);
}
