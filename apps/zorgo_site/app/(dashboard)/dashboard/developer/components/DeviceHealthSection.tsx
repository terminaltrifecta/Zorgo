"use client";

import { useMemo, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { useMetric, useModalStore } from "@zorgo";
import type { MetricRequestParams } from "@zorgo";
import { formatEstDateTime } from "../devMetricsUi";

export type BucketBreakdown = Record<
	string,
	{ total: number; online: number; failureReasons: string[] }
>;

interface DeviceHealthSectionProps {
	startDate: Date;
	endDate: Date;
	franchiseId: number;
	locationId: number[];
	/** Dark page shell: light text and borders. */
	developerMetrics?: boolean;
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

function HealthLegend({ developerMetrics }: { developerMetrics?: boolean }) {
	return (
		<div
			className={cn(
				"flex items-center gap-4 text-xs",
				developerMetrics ? "text-white/70" : "text-muted-foreground",
			)}
		>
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
	developerMetrics?: boolean;
}

function DeviceBarChart({
	points,
	deviceLabel,
	bucketBreakdown,
	developerMetrics,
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
					const bucketLabel = formatEstDateTime(p.bucket);
					return (
						<div
							key={p.bucket}
							className="relative flex flex-col justify-end shrink-0"
							style={{ width: 10, height: 40 }}
							title={`${bucketLabel} — ${cfg.label} (${(p.value * 100).toFixed(0)}%)`}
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
					const timestamp = formatEstDateTime(hovered.bucket);
					return (
						<div
							role="tooltip"
							className={cn(
								"fixed z-50 rounded-lg border shadow-md p-3 text-xs min-w-[180px] pointer-events-none",
								developerMetrics
									? "border-white/15 bg-backgroundBlack text-white"
									: "border-border bg-card text-foreground",
							)}
							style={{
								left: hovered.rect.left + hovered.rect.width / 2,
								top: hovered.rect.top - 8,
								transform: "translate(-50%, -100%)",
							}}>
							<div className="font-medium">{timestamp}</div>
							<div className="mt-1">
								{cfg.label} ({(p.value * 100).toFixed(0)}%)
							</div>
							{breakdown != null ? (
								<div
									className={cn(
										"mt-1",
										developerMetrics ? "text-white/70" : "text-muted-foreground",
									)}
								>
									{breakdown.online} of {breakdown.total} checks healthy
								</div>
							) : (
								<div
									className={cn(
										"mt-1",
										developerMetrics ? "text-white/70" : "text-muted-foreground",
									)}
								>
									—
								</div>
							)}
							{breakdown?.failureReasons &&
								breakdown.failureReasons.length > 0 && (
									<div className="mt-2">
										<div
											className={cn(
												"mb-1",
												developerMetrics
													? "text-white/70"
													: "text-muted-foreground",
											)}
										>
											Reasons:
										</div>
										<ul className="space-y-0.5">
											{breakdown.failureReasons.map((r) => (
												<li key={r}>
													<code
														className={cn(
															"rounded px-1 py-0.5 text-[10px] font-mono",
															developerMetrics
																? "bg-white/10 text-white/90"
																: "bg-muted",
														)}
													>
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
				<div
					className={cn(
						"flex justify-between text-[10px] mt-0.5 px-px",
						developerMetrics ? "text-white/55" : "text-muted-foreground",
					)}
				>
					<span>{formatEstDateTime(firstBucket)}</span>
					<span>{formatEstDateTime(lastBucket)}</span>
				</div>
			)}
		</div>
	);
}

interface DeviceRowProps {
	deviceId: string;
	label: string;
	deviceType: string;
	points: { bucket: string; value: number }[];
	bucketBreakdown?: BucketBreakdown;
	onOpenDetail: (deviceId: string, label: string) => void;
	developerMetrics?: boolean;
}

function DeviceRow({
	deviceId,
	label,
	deviceType,
	points,
	bucketBreakdown,
	onOpenDetail,
	developerMetrics,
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
		<div
			className={cn(
				"space-y-2 rounded-lg border border-transparent p-2 -m-2 transition-colors",
				developerMetrics
					? "hover:border-white/20 hover:bg-white/[0.04]"
					: "hover:border-border hover:bg-muted/20",
			)}
		>
			<div className="flex items-center gap-2 flex-wrap">
				<button
					type="button"
					className={cn(
						"text-sm font-medium text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded",
						developerMetrics
							? "text-white hover:text-white/90"
							: "text-foreground hover:text-primary",
					)}
					onClick={() => onOpenDetail(deviceId, label)}
				>
					{label}
				</button>
				<span
					className={cn(
						"inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide",
						developerMetrics
							? "bg-white/10 text-white/70"
							: "bg-muted text-muted-foreground",
					)}
				>
					{deviceType}
				</span>
				{avgHealth !== null && (
					<>
						<span
							className={cn(
								"inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium",
								statusCfg.barClass,
								developerMetrics ? "text-black" : "text-foreground/90",
							)}
						>
							{(avgHealth * 100).toFixed(0)}% avg
						</span>
						{worstStatus !== overallStatus && worstValue !== null && (
							<span
								className={cn(
									"text-xs",
									developerMetrics ? "text-white/60" : "text-muted-foreground",
								)}
							>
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
				developerMetrics={developerMetrics}
			/>
		</div>
	);
}

export function DeviceHealthSection({
	startDate,
	endDate,
	franchiseId,
	locationId,
	developerMetrics,
}: DeviceHealthSectionProps) {
	const openModal = useModalStore((s) => s.openModal);

	const healthParams = useMemo(
		() => buildHealthParams(startDate, endDate, franchiseId, locationId),
		[startDate, endDate, franchiseId, locationId],
	);

	const {
		data: healthData,
		loading: healthLoading,
		error: healthError,
	} = useMetric(healthParams);

	const handleOpenDetail = useCallback(
		(deviceId: string, label: string) => {
			openModal({
				type: "DEVICE_HEALTH_DETAIL_MODAL",
				props: {
					deviceId,
					deviceLabel: label,
					franchiseId,
					locationId,
					startDate,
					endDate,
				},
			});
		},
		[openModal, franchiseId, locationId, startDate, endDate],
	);

	if (healthLoading) {
		return (
			<div
				className={cn(
					"flex min-h-[120px] items-center justify-center text-sm",
					developerMetrics ? "text-white/70" : "text-muted-foreground",
				)}
			>
				Loading device health…
			</div>
		);
	}

	if (healthError) {
		return (
			<div className="flex min-h-[120px] items-center justify-center flex-col gap-1 text-sm">
				<span className="text-destructive">{healthError}</span>
				<span
					className={cn(
						"text-xs",
						developerMetrics ? "text-white/60" : "text-muted-foreground",
					)}
				>
					Try adjusting the date range or location filter.
				</span>
			</div>
		);
	}

	if (!healthData || healthData.result.kind !== "multi_timeseries") {
		return (
			<div
				className={cn(
					"flex min-h-[120px] items-center justify-center text-sm",
					developerMetrics ? "text-white/70" : "text-muted-foreground",
				)}
			>
				No device health data for this franchise and period. Ensure POS devices
				are emitting{" "}
				<code
					className={cn(
						"text-xs",
						developerMetrics ? "text-white/90" : undefined,
					)}
				>
					device_health_check
				</code>{" "}
				events.
			</div>
		);
	}

	const { series } = healthData.result;
	if (series.length === 0) {
		return (
			<div
				className={cn(
					"flex min-h-[120px] items-center justify-center text-sm",
					developerMetrics ? "text-white/70" : "text-muted-foreground",
				)}
			>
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
				<HealthLegend developerMetrics={developerMetrics} />
				{unhealthyCount > 0 && (
					<span className="text-xs text-destructive font-medium">
						{unhealthyCount} of {series.length} device
						{series.length !== 1 ? "s" : ""} below healthy threshold
					</span>
				)}
			</div>
			<p
				className={cn(
					"text-xs",
					developerMetrics ? "text-white/65" : "text-muted-foreground",
				)}
			>
				Click a device name to open recent sync failures and the latest periodic
				checks.
			</p>
			<div className="space-y-5">
				{series.map((s) => {
					const meta = s.meta as {
						deviceType?: string;
						deviceId?: string | number;
						bucketBreakdown?: BucketBreakdown;
					};
					const id = meta?.deviceId != null ? String(meta.deviceId) : s.seriesId;
					return (
						<DeviceRow
							key={s.seriesId}
							deviceId={id}
							label={s.label}
							deviceType={meta?.deviceType ?? "device"}
							points={s.points}
							bucketBreakdown={meta?.bucketBreakdown}
							onOpenDetail={handleOpenDetail}
							developerMetrics={developerMetrics}
						/>
					);
				})}
			</div>
		</div>
	);
}
