"use client";

import { useMemo } from "react";
import { useMetric } from "@zorgo";
import type { MetricRequestParams } from "@zorgo";
import type { MetricResponse } from "@zorgo/universal/schemas";

interface DeviceHealthSectionProps {
	startDate: Date;
	endDate: Date;
	franchiseId: number;
	locationId: number[];
}

function buildHealthParams(
	startDate: Date,
	endDate: Date,
	franchiseId: number,
	locationId: number[]
): MetricRequestParams {
	return {
		metricId: "device_health",
		franchiseId,
		locationId: locationId.length ? locationId : undefined,
		startDate: startDate.toISOString(),
		endDate: endDate.toISOString(),
		groupSize: "hour",
		comparison: "none",
		timezone: "UTC",
		page: 1,
		pageSize: 50,
	};
}

function buildErrorsCountParams(
	startDate: Date,
	endDate: Date,
	franchiseId: number
): MetricRequestParams {
	return {
		metricId: "system_errors_count",
		franchiseId,
		startDate: startDate.toISOString(),
		endDate: endDate.toISOString(),
		groupSize: "hour",
		comparison: "none",
		timezone: "UTC",
		page: 1,
		pageSize: 50,
	};
}

function barColor(value: number): string {
	if (value >= 0.9) return "bg-emerald-500";
	if (value >= 0.5) return "bg-amber-500";
	return "bg-red-500";
}

export function DeviceHealthSection({
	startDate,
	endDate,
	franchiseId,
	locationId,
}: DeviceHealthSectionProps) {
	const healthParams = useMemo(
		() => buildHealthParams(startDate, endDate, franchiseId, locationId),
		[startDate, endDate, franchiseId, locationId]
	);
	const errorsParams = useMemo(
		() => buildErrorsCountParams(startDate, endDate, franchiseId),
		[startDate, endDate, franchiseId]
	);

	const { data: healthData, loading: healthLoading, error: healthError } = useMetric(healthParams);
	const { data: errorsData } = useMetric(errorsParams);

	const errorBuckets = useMemo(() => {
		if (!errorsData || errorsData.result.kind !== "timeseries") return new Set<string>();
		const set = new Set<string>();
		for (const p of errorsData.result.points) {
			if (p.value > 0) set.add(p.bucket);
		}
		return set;
	}, [errorsData]);

	if (healthLoading) {
		return (
			<div className="flex min-h-[120px] items-center justify-center text-sm text-muted-foreground">
				Loading device health…
			</div>
		);
	}

	if (healthError) {
		return (
			<div className="flex min-h-[120px] items-center justify-center text-sm text-destructive">
				{healthError}
			</div>
		);
	}

	if (!healthData || healthData.result.kind !== "multi_timeseries") {
		return (
			<div className="flex min-h-[120px] items-center justify-center text-sm text-muted-foreground">
				No device health data. Select a location with POS or kiosk devices.
			</div>
		);
	}

	const { series } = healthData.result;
	if (series.length === 0) {
		return (
			<div className="flex min-h-[120px] items-center justify-center text-sm text-muted-foreground">
				No devices with health data for the selected location and period.
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{series.map((s) => (
				<div key={s.seriesId} className="space-y-2">
					<div className="text-sm font-medium text-foreground">{s.label}</div>
					<div className="flex items-end gap-0.5 overflow-x-auto pb-2">
						{s.points.map((p) => {
							const hasError = errorBuckets.has(p.bucket);
							const value = p.value;
							const height = Math.max(4, Math.round(value * 32));
							return (
								<div
									key={p.bucket}
									className="flex flex-col items-center shrink-0"
									title={`${new Date(p.bucket).toLocaleString()} — ${(value * 100).toFixed(0)}% healthy${hasError ? " (errors reported)" : ""}`}
								>
									<div className="relative w-3 min-w-[12px] flex flex-col justify-end h-8">
										<div
											className={`w-full ${barColor(value)} rounded-t transition-colors`}
											style={{ height: `${height}px` }}
										/>
										{hasError && (
											<span
												className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-red-600 border border-background"
												aria-label="Error in this period"
											/>
										)}
									</div>
								</div>
							);
						})}
					</div>
				</div>
			))}
		</div>
	);
}
