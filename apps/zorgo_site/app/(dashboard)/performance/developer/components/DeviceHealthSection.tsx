"use client";

import { useMemo, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { useMetric, useModalStore } from "@zorgo";
import type { MetricRequestParams } from "@zorgo";
import { formatEstDateTime } from "@/lib/devMetricsUi";

export type BucketBreakdown = Record<
	string,
	{
		total: number;
		online: number;
		failureReasons: string[];
		observedChecks: number;
		expectedChecks: number;
		missedChecks: number;
		isUnresponsive: boolean;
	}
>;

interface DeviceHealthSectionProps {
	startDate: Date;
	endDate: Date;
	franchiseId: number;
	locationId: number[];
	developerMetrics?: boolean;
}

type ChartPoint = {
	bucket: string;
	value: number;
	meta?: Record<string, unknown>;
};

type HealthStatus = "healthy" | "degraded" | "unhealthy" | "no-data";
type SyncVisualState =
	| "neutral"
	| "started"
	| "success"
	| "recovered"
	| "failure"
	| "timeout"
	| "disconnected";

const DAY_MS = 24 * 60 * 60 * 1000;

function pickHealthGroupSize(
	startDate: Date,
	endDate: Date,
): MetricRequestParams["groupSize"] {
	const rangeMs = Math.max(0, endDate.getTime() - startDate.getTime());
	const rangeDays = rangeMs / DAY_MS;
	if (rangeDays <= 7) return "hour";
	if (rangeDays <= 31) return "four_hour";
	if (rangeDays <= 365) return "day";
	if (rangeDays <= 365 * 7) return "week";
	return "month";
}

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
	healthy: { barClass: "bg-success", label: "Healthy", dotClass: "bg-success" },
	degraded: { barClass: "bg-warning", label: "Degraded", dotClass: "bg-warning" },
	unhealthy: { barClass: "bg-destructive", label: "Unhealthy", dotClass: "bg-destructive" },
	"no-data": {
		barClass: "bg-muted-foreground/30",
		label: "No data",
		dotClass: "bg-muted-foreground/30",
	},
};

const SYNC_STATUS_CONFIG: Record<
	SyncVisualState,
	{ barClass: string; label: string; dotClass: string }
> = {
	neutral: {
		barClass: "bg-slate-400/35",
		label: "No activity",
		dotClass: "bg-slate-400/50",
	},
	started: {
		barClass: "bg-sky-400",
		label: "In progress",
		dotClass: "bg-sky-400",
	},
	success: { barClass: "bg-success", label: "Success", dotClass: "bg-success" },
	recovered: { barClass: "bg-emerald-400", label: "Recovered", dotClass: "bg-emerald-400" },
	failure: { barClass: "bg-destructive", label: "Failure", dotClass: "bg-destructive" },
	timeout: { barClass: "bg-orange-500", label: "Timeout", dotClass: "bg-orange-500" },
	disconnected: {
		barClass: "bg-rose-500",
		label: "Disconnected",
		dotClass: "bg-rose-500",
	},
};

function HealthLegend({ developerMetrics }: { developerMetrics?: boolean }) {
	return (
		<div
			className={cn(
				"flex flex-wrap items-center gap-4 text-xs",
				developerMetrics ? "text-white/70" : "text-muted-foreground",
			)}
		>
			{(["healthy", "degraded", "unhealthy"] as HealthStatus[]).map((status) => (
				<span key={status} className="flex items-center gap-1.5">
					<span className={`inline-block h-2.5 w-2.5 rounded-sm ${STATUS_CONFIG[status].barClass}`} />
					{STATUS_CONFIG[status].label}
				</span>
			))}
			<span className="flex items-center gap-1.5">
				<span className="inline-block h-2.5 w-2.5 rounded-sm bg-slate-400/50" />
				Sync idle
			</span>
			<span className="flex items-center gap-1.5">
				<span className="inline-block h-2.5 w-2.5 rounded-sm bg-sky-400" />
				Sync in progress
			</span>
		</div>
	);
}

function formatRelativeDuration(ms: number): string {
	const totalSeconds = Math.max(0, Math.floor(ms / 1000));
	if (totalSeconds < 60) return `${totalSeconds}s ago`;
	const totalMinutes = Math.floor(totalSeconds / 60);
	if (totalMinutes < 60) return `${totalMinutes}m ago`;
	const totalHours = Math.floor(totalMinutes / 60);
	if (totalHours < 24) return `${totalHours}h ago`;
	return `${Math.floor(totalHours / 24)}d ago`;
}

function getLastSeenState(lastSeen: string | null) {
	if (!lastSeen) {
		return {
			isStale: true,
			label: "Last seen unknown",
			detail: "No heartbeat has been recorded for this device.",
		};
	}
	const parsed = new Date(lastSeen);
	if (Number.isNaN(parsed.getTime())) {
		return {
			isStale: true,
			label: "Last seen invalid",
			detail: "Device last_seen could not be parsed.",
		};
	}
	const ageMs = Date.now() - parsed.getTime();
	return {
		isStale: ageMs > 60_000,
		label: `Last seen ${formatRelativeDuration(ageMs)}`,
		detail: formatEstDateTime(parsed, true),
	};
}

function getSyncState(point: ChartPoint): SyncVisualState {
	const state = String(point.meta?.visualState ?? "neutral");
	return state in SYNC_STATUS_CONFIG ? (state as SyncVisualState) : "neutral";
}

function DeviceBarChart({
	points,
	deviceLabel,
	bucketBreakdown,
	developerMetrics,
	compact,
	timelineKind,
	onBucketClick,
}: {
	points: ChartPoint[];
	deviceLabel: string;
	bucketBreakdown?: BucketBreakdown;
	developerMetrics?: boolean;
	compact?: boolean;
	timelineKind: "overview" | "periodic" | "sync";
	onBucketClick?: (bucket: string) => void;
}) {
	const [hoveredBucket, setHoveredBucket] = useState<string | null>(null);
	const chartHeight = compact ? 24 : 40;
	const chartTemplateColumns =
		points.length > 0 ? `repeat(${points.length}, minmax(0, 1fr))` : undefined;
	const firstBucket = points[0]?.bucket;
	const lastBucket = points[points.length - 1]?.bucket;

	return (
		<div>
			<div className="relative">
				<div
					className={cn("grid min-w-0 items-end gap-px", !compact && "pb-1")}
					style={{ gridTemplateColumns: chartTemplateColumns }}
					role="img"
					aria-label={`Health timeline for ${deviceLabel}`}
				>
					{points.map((point) => {
						const syncState = timelineKind === "sync" ? getSyncState(point) : null;
						const periodicStatus = timelineKind === "sync" ? null : getHealthStatus(point.value);
						const config =
							timelineKind === "sync"
								? SYNC_STATUS_CONFIG[syncState ?? "neutral"]
								: STATUS_CONFIG[periodicStatus ?? "no-data"];
						const heightPx = Math.max(2, Math.round(point.value * chartHeight));
						const bucketLabel = formatEstDateTime(point.bucket);

						return (
							<button
								key={point.bucket}
								type="button"
								className="relative flex min-w-0 flex-col justify-end overflow-hidden rounded-[2px] focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/60"
								style={{ height: chartHeight }}
								title={`${bucketLabel} — ${config.label}`}
								onMouseEnter={() => setHoveredBucket(point.bucket)}
								onMouseLeave={() => setHoveredBucket(null)}
								onClick={() => onBucketClick?.(point.bucket)}
							>
								<div
									className={cn("w-full rounded-t transition-colors", config.barClass)}
									style={{ height: heightPx }}
								/>
							</button>
						);
					})}
				</div>

				{hoveredBucket &&
					(() => {
						const point = points.find((entry) => entry.bucket === hoveredBucket);
						if (!point) return null;
						const breakdown = bucketBreakdown?.[hoveredBucket];
						const syncState = timelineKind === "sync" ? getSyncState(point) : null;
						const config =
							timelineKind === "sync"
								? SYNC_STATUS_CONFIG[syncState ?? "neutral"]
								: STATUS_CONFIG[getHealthStatus(point.value)];
						return (
							<div
								role="tooltip"
								className={cn(
									"absolute left-1/2 top-0 z-50 min-w-[190px] -translate-x-1/2 -translate-y-[calc(100%+8px)] rounded-lg border p-3 text-xs shadow-md",
									developerMetrics
										? "border-white/15 bg-backgroundBlack text-white"
										: "border-border bg-card text-foreground",
								)}
							>
								<div className="font-medium">{formatEstDateTime(hoveredBucket)}</div>
								<div className="mt-1">{config.label}</div>
								{timelineKind === "sync" ? (
									<div className={cn("mt-1", developerMetrics ? "text-white/70" : "text-muted-foreground")}>
										{Number(point.meta?.eventCount ?? 0) === 0
											? "No sync events recorded in this bucket."
											: `${point.meta?.eventCount} sync event${Number(point.meta?.eventCount) === 1 ? "" : "s"} in this bucket.`}
									</div>
								) : breakdown ? (
									<>
										<div className={cn("mt-1", developerMetrics ? "text-white/70" : "text-muted-foreground")}>
											{breakdown.online} of {breakdown.total} checks healthy
										</div>
										<div className={cn("mt-1", developerMetrics ? "text-white/70" : "text-muted-foreground")}>
											Observed {breakdown.observedChecks} of {breakdown.expectedChecks} expected checks
										</div>
										{breakdown.isUnresponsive && (
											<div className="mt-1 text-destructive">
												Missed {breakdown.missedChecks} expected checks in this bucket
											</div>
										)}
									</>
								) : (
									<div className={cn("mt-1", developerMetrics ? "text-white/70" : "text-muted-foreground")}>
										{(point.value * 100).toFixed(0)}%
									</div>
								)}
							</div>
						);
					})()}
			</div>

			{!compact && firstBucket && lastBucket && (
				<div
					className={cn(
						"mt-0.5 flex justify-between px-px text-[10px]",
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

function DeviceRow({
	deviceId,
	label,
	deviceType,
	lastSeen,
	points,
	bucketBreakdown,
	onSelectRow,
	onBucketClick,
	selected,
	developerMetrics,
}: {
	deviceId: string;
	label: string;
	deviceType: string;
	lastSeen: string | null;
	points: ChartPoint[];
	bucketBreakdown?: BucketBreakdown;
	onSelectRow: (deviceId: string, label: string) => void;
	onBucketClick: (bucket: string) => void;
	selected?: boolean;
	developerMetrics?: boolean;
}) {
	const avgHealth =
		points.length > 0 ? points.reduce((sum, point) => sum + point.value, 0) / points.length : null;
	const worstValue = points.length > 0 ? Math.min(...points.map((point) => point.value)) : null;
	const overallStatus = getHealthStatus(avgHealth ?? 0);
	const worstStatus = getHealthStatus(worstValue ?? 0);
	const statusCfg = STATUS_CONFIG[overallStatus];
	const lastSeenState = getLastSeenState(lastSeen);

	return (
		<button
			type="button"
			className={cn(
				"w-full space-y-2 rounded-lg p-2 text-left transition-colors",
				selected && "border-primary/50",
				developerMetrics ? "hover:bg-white/[0.04]" : "hover:bg-muted/20",
			)}
			onClick={() => onSelectRow(deviceId, label)}
		>
			<div className="flex flex-wrap items-center gap-2">
				<div className={cn("text-sm font-medium", developerMetrics ? "text-white" : "text-foreground")}>
					{label}
				</div>
				<span
					className={cn(
						"inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide",
						developerMetrics ? "bg-white/10 text-white/70" : "bg-muted text-muted-foreground",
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
									developerMetrics ? "text-white/90" : "text-foreground/90",
								)}
							>
							{(avgHealth * 100).toFixed(0)}% avg
						</span>
						{worstStatus !== overallStatus && worstValue !== null && (
							<span className={cn("text-xs", developerMetrics ? "text-white/60" : "text-muted-foreground")}>
								· worst {(worstValue * 100).toFixed(0)}%
							</span>
						)}
					</>
				)}
			</div>

			<div
				className={cn(
					"flex flex-wrap items-center gap-x-2 gap-y-1 text-xs",
					lastSeenState.isStale
						? "text-destructive"
						: developerMetrics
							? "text-white/60"
							: "text-muted-foreground",
				)}
			>
				<span>{lastSeenState.label}</span>
				<span>{lastSeenState.detail}</span>
			</div>

			<DeviceBarChart
				points={points}
				deviceLabel={label}
				bucketBreakdown={bucketBreakdown}
				developerMetrics={developerMetrics}
				timelineKind="overview"
				onBucketClick={onBucketClick}
			/>
		</button>
	);
}

export function DeviceHealthSection({
	startDate,
	endDate,
	franchiseId,
	locationId,
	developerMetrics,
}: DeviceHealthSectionProps) {
	const openModal = useModalStore((state) => state.openModal);
	const [selectedDevice, setSelectedDevice] = useState<{ deviceId: string; label: string } | null>(null);
	const healthGroupSize = useMemo(() => pickHealthGroupSize(startDate, endDate), [startDate, endDate]);

	const healthParams = useMemo<MetricRequestParams>(
		() => ({
			metricId: "device_health",
			franchiseId,
			locationId: locationId.length ? locationId : undefined,
			startDate: startDate.toISOString(),
			endDate: endDate.toISOString(),
			groupSize: healthGroupSize,
			comparison: "none",
			timezone: "UTC",
			page: 1,
			pageSize: 50,
		}),
		[franchiseId, locationId, startDate, endDate, healthGroupSize],
	);

	const selectedDeviceChecksParams = useMemo<MetricRequestParams>(
		() => ({
			metricId: "device_health_by_check",
			franchiseId,
			locationId: locationId.length ? locationId : undefined,
			deviceId: selectedDevice?.deviceId,
			startDate: startDate.toISOString(),
			endDate: endDate.toISOString(),
			groupSize: healthGroupSize,
			comparison: "none",
			timezone: "UTC",
			page: 1,
			pageSize: 500,
		}),
		[franchiseId, locationId, selectedDevice, startDate, endDate, healthGroupSize],
	);

	const { data: healthData, loading: healthLoading, error: healthError } = useMetric(healthParams);
	const {
		data: selectedDeviceChecksData,
		loading: selectedDeviceChecksLoading,
		error: selectedDeviceChecksError,
	} = useMetric(selectedDeviceChecksParams);

	const openBucketModal = useCallback(
		(deviceId: string, deviceLabel: string, bucketStart: string) => {
			openModal({
				type: "DEVICE_HEALTH_BUCKET_MODAL",
				props: {
					deviceId,
					deviceLabel,
					franchiseId,
					locationId,
					startDate,
					endDate,
					groupSize: healthGroupSize,
					bucketStart,
				},
			});
		},
		[openModal, franchiseId, locationId, startDate, endDate, healthGroupSize],
	);

	if (healthLoading) {
		return <div className={cn("flex min-h-[120px] items-center justify-center text-sm", developerMetrics ? "text-white/70" : "text-muted-foreground")}>Loading device health…</div>;
	}

	if (healthError) {
		return <div className="text-sm text-destructive">{healthError}</div>;
	}

	if (!healthData || healthData.result.kind !== "multi_timeseries") {
		return <div className={cn("flex min-h-[120px] items-center justify-center text-sm", developerMetrics ? "text-white/70" : "text-muted-foreground")}>No device health data for this period.</div>;
	}

	const selectedCheckSeries =
		selectedDeviceChecksData?.result.kind === "multi_timeseries"
			? selectedDeviceChecksData.result.series
			: [];

	const periodicSeries = selectedCheckSeries.filter((series) => series.meta?.timelineKind === "periodic");
	const syncSeries = selectedCheckSeries.filter((series) => series.meta?.timelineKind === "sync");

	return (
		<div className="space-y-5">
			<HealthLegend developerMetrics={developerMetrics} />

			<div className="space-y-5">
				{healthData.result.series.map((series) => {
					const meta = series.meta as {
						deviceType?: string;
						deviceId?: string | number;
						lastSeen?: string | null;
						bucketBreakdown?: BucketBreakdown;
					};
					const deviceId = meta?.deviceId != null ? String(meta.deviceId) : series.seriesId;
					const selected = selectedDevice?.deviceId === deviceId;

					return (
						<div key={series.seriesId} className="space-y-3">
							<DeviceRow
								deviceId={deviceId}
								label={series.label}
								deviceType={meta?.deviceType ?? "device"}
								lastSeen={meta?.lastSeen ?? null}
								points={series.points as ChartPoint[]}
								bucketBreakdown={meta?.bucketBreakdown}
								onSelectRow={(nextDeviceId, nextLabel) =>
									setSelectedDevice((prev) =>
										prev?.deviceId === nextDeviceId ? null : { deviceId: nextDeviceId, label: nextLabel },
									)
								}
								onBucketClick={(bucket) => openBucketModal(deviceId, series.label, bucket)}
								selected={selected}
								developerMetrics={developerMetrics}
							/>

							{selected && (
								<div className="space-y-4 pt-1">
									<div className={cn("text-xs uppercase tracking-wide", developerMetrics ? "text-white/65" : "text-muted-foreground")}>
										Expanded timelines
									</div>

									{selectedDeviceChecksLoading && (
										<div className={cn("text-sm", developerMetrics ? "text-white/70" : "text-muted-foreground")}>
											Loading timelines…
										</div>
									)}

									{!selectedDeviceChecksLoading && selectedDeviceChecksError && (
										<div className="text-sm text-destructive">{selectedDeviceChecksError}</div>
									)}

									{!selectedDeviceChecksLoading &&
										!selectedDeviceChecksError &&
										selectedCheckSeries.length === 0 && (
											<div className={cn("text-sm", developerMetrics ? "text-white/70" : "text-muted-foreground")}>
												No expanded timeline data for this device and date range.
											</div>
										)}

									{periodicSeries.length > 0 && (
										<div className="space-y-3">
											<div className={cn("text-xs uppercase tracking-wide", developerMetrics ? "text-white/60" : "text-muted-foreground")}>
												Heartbeat checks
											</div>
											{periodicSeries.map((checkSeries) => (
												<div key={checkSeries.seriesId} className="space-y-1.5">
													<div className={cn("text-xs font-medium", developerMetrics ? "text-white/85" : "text-foreground")}>
														{checkSeries.label}
													</div>
													<DeviceBarChart
														points={checkSeries.points as ChartPoint[]}
														deviceLabel={`${series.label} ${checkSeries.label}`}
														developerMetrics={developerMetrics}
														compact
														timelineKind="periodic"
														onBucketClick={(bucket) => openBucketModal(deviceId, series.label, bucket)}
													/>
												</div>
											))}
										</div>
									)}

									{syncSeries.length > 0 && (
										<div className="space-y-3">
											<div className={cn("text-xs uppercase tracking-wide", developerMetrics ? "text-white/60" : "text-muted-foreground")}>
												Synchronous events
											</div>
											{syncSeries.map((checkSeries) => (
												<div key={checkSeries.seriesId} className="space-y-1.5">
													<div className={cn("text-xs font-medium", developerMetrics ? "text-white/85" : "text-foreground")}>
														{checkSeries.label}
													</div>
													<DeviceBarChart
														points={checkSeries.points as ChartPoint[]}
														deviceLabel={`${series.label} ${checkSeries.label}`}
														developerMetrics={developerMetrics}
														compact
														timelineKind="sync"
														onBucketClick={(bucket) => openBucketModal(deviceId, series.label, bucket)}
													/>
												</div>
											))}
										</div>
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
