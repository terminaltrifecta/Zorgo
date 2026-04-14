"use client";

import type {
	MetricComparison,
	MetricFunnelStage,
} from "@zorgo/universal/schemas";
import { ArrowDown, ArrowUp } from "iconoir-react";
import { cn } from "@/lib/utils";
import { ComparisonBadge } from "../shared/ComparisonBadge";

interface FunnelSummaryProps {
	stages: MetricFunnelStage[];
	label: string;
	comparison?: MetricComparison | null;
	dashboardDark?: boolean;
}

export function FunnelSummary({
	stages,
	label,
	comparison,
	dashboardDark,
}: FunnelSummaryProps) {
	if (!stages.length) {
		return (
			<div
				className={cn(
					"flex h-48 items-center justify-center text-sm",
					dashboardDark ? "text-white/60" : "text-muted-foreground",
				)}
			>
				No funnel data available.
			</div>
		);
	}

	const maxValue = stages[0]?.value ?? 0;

	return (
		<div className="space-y-3">
			<div
				className={cn(
					"font-semibold tracking-tight text-lg",
					dashboardDark ? "text-white" : "text-foreground",
				)}
			>
				{label}
			</div>

			{comparison && (
				<ComparisonBadge comparison={comparison} dashboardDark={dashboardDark} />
			)}

			<div className="space-y-1">
				{stages.map((stage, i) => {
					const widthPercent =
						maxValue > 0 ? (stage.value / maxValue) * 100 : 0;
					const nextStage =
						i < stages.length - 1 ? stages[i + 1] : null;

					return (
						<div key={stage.stageId}>
							<div className="flex items-baseline justify-between mb-1">
								<span
									className={cn(
										"text-sm font-medium truncate",
										dashboardDark ? "text-white" : "text-foreground",
									)}
								>
									{stage.label}
								</span>
								<span
									className={cn(
										"text-sm tabular-nums ml-2 shrink-0",
										dashboardDark ? "text-white/65" : "text-muted-foreground",
									)}
								>
									{stage.value.toLocaleString()}
								</span>
							</div>

							<div
								className={cn(
									"h-7 rounded-sm overflow-hidden",
									dashboardDark ? "bg-white/10" : "bg-muted",
								)}
							>
								<div
									className={cn(
										"h-full rounded-sm transition-all",
										dashboardDark ? "bg-white" : "bg-primary",
									)}
									style={{
										width: `${Math.max(widthPercent, 1)}%`,
										opacity: 1 - i * 0.15,
									}}
								/>
							</div>

							{nextStage?.conversionRate != null && (
								<div
									className={cn(
										"flex items-center gap-2 py-1.5 pl-1 text-xs",
										dashboardDark ? "text-white/60" : "text-muted-foreground",
									)}
								>
									<span className="flex items-center gap-0.5">
										<ArrowDown className="h-3 w-3" aria-hidden />
										{(nextStage.conversionRate * 100).toFixed(1)}% conversion
									</span>
									{nextStage.comparison && (
										<span
											className={cn(
												"flex items-center gap-0.5 font-medium",
												nextStage.comparison.valueDelta.percent >= 0
													? "text-emerald-600 dark:text-emerald-400"
													: "text-rose-600 dark:text-rose-400",
											)}
										>
											{nextStage.comparison.valueDelta.percent >= 0 ? (
												<ArrowUp className="h-3 w-3" aria-hidden />
											) : (
												<ArrowDown className="h-3 w-3" aria-hidden />
											)}
											{Math.abs(nextStage.comparison.valueDelta.percent).toFixed(1)}%
										</span>
									)}
								</div>
							)}
						</div>
					);
				})}
			</div>
		</div>
	);
}
