"use client";

import { useMemo, useState, useCallback } from "react";
import { format } from "date-fns";
import { useMetric } from "@zorgo";
import type { MetricRequestParams } from "@zorgo";

export type BucketBreakdown = Record<
	string,
	{ total: number; online: number; failureReasons: string[] }
>;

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
	locationId: number[],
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

type HealthStatus = "healthy" | "degraded" | "unhealthy" | "no-data";

function getHealthStatus(value: number | null): HealthStatus {
	if (value === null) return "no-data";
	if (value >= 0.9) return "healthy";
	if (value >= 0.5) return "degraded";
	return "unhealthy";
}

const STATUS_CONFIG: Record<
	HealthStatus,
	{ barClass: string; label: string; dotClass: string }
> = {
	healthy: {
		barClass: "bg-success",
		label: "Healthy",
		dotClass: "bg-success",
	},
	degraded: {
		barClass: "bg-warning",
		label: "Degraded",
		dotClass: "bg-warning",
	},
	unhealthy: {
		barClass: "bg-destructive",
		label: "Unhealthy",
		dotClass: "bg-destructive",
	},
	"no-data": {
		barClass: "bg-muted-foreground/30",
		label: "No data",
		dotClass: "bg-muted-foreground/30",
	},
};

function HealthLegend() {
	return (
		<div className="flex items-center gap-4 text-xs text-muted-foreground">
			{(["healthy", "degraded", "unhealthy"] as HealthStatus[]).map((s) => (
				<span key={s} className="flex items-center gap-1.5">
					<span
						className={`inline-block w-2.5 h-2.5 rounded-sm ${STATUS_CONFIG[s].barClass}`}
						aria-hidden="true"
					/>
					{STATUS_CONFIG[s].label}
					{s === "healthy" && " (≥90%)"}
					{s === "degraded" && " (50–89%)"}
					{s === "unhealthy" && " (<50%)"}
				</span>
			))}
		</div>
	);
}

interface DeviceBarChartProps {
	points: { bucket: string; value: number }[];
	deviceLabel: string;
	bucketBreakdown?: BucketBreakdown;
}

function DeviceBarChart({
	points,
	deviceLabel,
	bucketBreakdown,
}: DeviceBarChartProps) {
	const firstBucket = points[0]?.bucket;
	const lastBucket = points[points.length - 1]?.bucket;

	const [hovered, setHovered] = useState<{
		bucket: string;
		rect: DOMRect;
	} | null>(null);

	const handleMouseEnter = useCallback(
		(bucket: string, e: React.MouseEvent<HTMLDivElement>) => {
			const rect = e.currentTarget.getBoundingClientRect();
			setHovered({ bucket, rect });
		},
		[],
	);
	const handleMouseLeave = useCallback(() => setHovered(null), []);

	return (
		<div>
			<div
				className="flex items-end gap-px overflow-x-auto pb-1 thin-h-scroll"
				role="img"
				aria-label={`Health timeline for ${deviceLabel}`}>
				{points.map((p) => {
					const status = getHealthStatus(p.value);
					const heightPx = Math.max(2, Math.round(p.value * 40));
					const cfg = STATUS_CONFIG[status];
					return (
						<div
							key={p.bucket}
							className="relative flex flex-col justify-end shrink-0"
							style={{ width: 10, height: 40 }}
							title={`${new Date(p.bucket).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" })} UTC — ${cfg.label} (${(p.value * 100).toFixed(0)}%)`}
							onMouseEnter={(e) => handleMouseEnter(p.bucket, e)}
							onMouseLeave={handleMouseLeave}>
							<div
								className={`w-full rounded-t transition-colors ${cfg.barClass}`}
								style={{ height: heightPx }}
								aria-hidden="true"
							/>
						</div>
					);
				})}
			</div>

			{/* Hover tooltip */}
			{hovered &&
				(() => {
					const p = points.find((x) => x.bucket === hovered.bucket);
					if (!p) return null;
					const cfg = STATUS_CONFIG[getHealthStatus(p.value)];
					const breakdown = bucketBreakdown?.[hovered.bucket];
					const timestamp = new Date(hovered.bucket).toLocaleString("en-US", {
						month: "short",
						day: "numeric",
						hour: "numeric",
						minute: "2-digit",
						timeZone: "UTC",
					});
					return (
						<div
							role="tooltip"
							className="fixed z-50 rounded-lg border border-border bg-card shadow-md p-3 text-xs text-foreground min-w-[180px] pointer-events-none"
							style={{
								left: hovered.rect.left + hovered.rect.width / 2,
								top: hovered.rect.top - 8,
								transform: "translate(-50%, -100%)",
							}}>
							<div className="font-medium">{timestamp} UTC</div>
							<div className="mt-1">
								{cfg.label} ({(p.value * 100).toFixed(0)}%)
							</div>
							{breakdown != null ? (
								<div className="mt-1 text-muted-foreground">
									{breakdown.online} of {breakdown.total} checks online
								</div>
							) : (
								<div className="mt-1 text-muted-foreground">—</div>
							)}
							{breakdown?.failureReasons &&
								breakdown.failureReasons.length > 0 && (
									<div className="mt-2">
										<div className="text-muted-foreground mb-1">Reasons:</div>
										<ul className="space-y-0.5">
											{breakdown.failureReasons.map((r) => (
												<li key={r}>
													<code className="rounded bg-muted px-1 py-0.5 text-[10px] font-mono">
														{r}
													</code>
												</li>
											))}
										</ul>
									</div>
								)}
						</div>
					);
				})()}

			{firstBucket && lastBucket && (
				<div className="flex justify-between text-[10px] text-muted-foreground mt-0.5 px-px">
					<span>{format(new Date(firstBucket), "MMM d, ha")} UTC</span>
					<span>{format(new Date(lastBucket), "MMM d, ha")} UTC</span>
				</div>
			)}
		</div>
	);
}

interface DeviceRowProps {
	label: string;
	deviceType: string;
	points: { bucket: string; value: number }[];
	bucketBreakdown?: BucketBreakdown;
}

function DeviceRow({
	label,
	deviceType,
	points,
	bucketBreakdown,
}: DeviceRowProps) {
	const avgHealth =
		points.length > 0
			? points.reduce((sum, p) => sum + p.value, 0) / points.length
			: null;

	const worstValue =
		points.length > 0 ? Math.min(...points.map((p) => p.value)) : null;

	const overallStatus = getHealthStatus(avgHealth ?? 0);
	const worstStatus = getHealthStatus(worstValue ?? 0);
	const statusCfg = STATUS_CONFIG[overallStatus];

	return (
		<div className="space-y-2">
			<div className="flex items-center gap-2 flex-wrap">
				<span className="text-sm font-medium text-foreground">{label}</span>
				<span className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
					{deviceType}
				</span>
				{avgHealth !== null && (
					<>
						<span
							className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium ${statusCfg.barClass} text-foreground/90`}
							style={{ color: "var(--card)" }}>
							{(avgHealth * 100).toFixed(0)}% avg
						</span>
						{worstStatus !== overallStatus && worstValue !== null && (
							<span className="text-xs text-muted-foreground">
								· worst {(worstValue * 100).toFixed(0)}%
							</span>
						)}
					</>
				)}
			</div>
			<DeviceBarChart
				points={points}
				deviceLabel={label}
				bucketBreakdown={bucketBreakdown}
			/>
		</div>
	);
}

export function DeviceHealthSection({
	startDate,
	endDate,
	franchiseId,
	locationId,
}: DeviceHealthSectionProps) {
	const healthParams = useMemo(
		() => buildHealthParams(startDate, endDate, franchiseId, locationId),
		[startDate, endDate, franchiseId, locationId],
	);

	const {
		data: healthData,
		loading: healthLoading,
		error: healthError,
	} = useMetric(healthParams);

	if (healthLoading) {
		return (
			<div className="flex min-h-[120px] items-center justify-center text-sm text-muted-foreground">
				Loading device health…
			</div>
		);
	}

	if (healthError) {
		return (
			<div className="flex min-h-[120px] items-center justify-center flex-col gap-1 text-sm">
				<span className="text-destructive">{healthError}</span>
				<span className="text-muted-foreground text-xs">
					Try adjusting the date range or location filter.
				</span>
			</div>
		);
	}

	if (!healthData || healthData.result.kind !== "multi_timeseries") {
		return (
			<div className="flex min-h-[120px] items-center justify-center text-sm text-muted-foreground">
				No device health data. Select a specific location that has POS or kiosk
				devices.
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

	const unhealthyCount = series.filter((s) => {
		if (!s.points.length) return true;
		const avg = s.points.reduce((sum, p) => sum + p.value, 0) / s.points.length;
		return avg < 0.9;
	}).length;

	return (
		<div className="space-y-5">
			<div className="flex items-center justify-between flex-wrap gap-2">
				<HealthLegend />
				{unhealthyCount > 0 && (
					<span className="text-xs text-destructive font-medium">
						{unhealthyCount} of {series.length} device
						{series.length !== 1 ? "s" : ""} below healthy threshold
					</span>
				)}
			</div>
			<div className="space-y-5">
				{series.map((s) => (
					<DeviceRow
						key={s.seriesId}
						label={s.label}
						deviceType={
							(s.meta as { deviceType?: string })?.deviceType ?? "device"
						}
						points={s.points}
						bucketBreakdown={
							(s.meta as { bucketBreakdown?: BucketBreakdown })?.bucketBreakdown
						}
					/>
				))}
			</div>
		</div>
	);
}
