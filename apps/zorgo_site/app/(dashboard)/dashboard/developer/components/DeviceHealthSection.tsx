"use client";

import { useMemo, useState, useCallback, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { useMetric, useModalStore } from "@zorgo";
import type { MetricRequestParams } from "@zorgo";
import { formatEstDateTime } from "../devMetricsUi";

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
	/** Dark page shell: light text and borders. */
	developerMetrics?: boolean;
}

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

type ChartPoint = { bucket: string; value: number };
type UnresponsiveRange = { start: number; end: number };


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
					{s === "degraded" && " (50-89%)"}
					{s === "unhealthy" && " (<50%)"}
				</span>
			))}
			<span key="unresponsive" className="flex items-center gap-1.5">
				<span
					className={cn(
						"inline-block h-2.5 w-2.5 rounded-sm border border-destructive/60",
						developerMetrics
							? "bg-[repeating-linear-gradient(135deg,rgba(248,113,113,0.92),rgba(248,113,113,0.92)_2px,transparent_2px,transparent_4px)]"
							: "bg-[repeating-linear-gradient(135deg,rgba(220,38,38,0.85),rgba(220,38,38,0.85)_2px,transparent_2px,transparent_4px)]",
					)}
					aria-hidden="true"
				/>
				Unresponsive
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
	const totalDays = Math.floor(totalHours / 24);
	return `${totalDays}d ago`;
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

interface DeviceBarChartProps {
	points: ChartPoint[];
	deviceLabel: string;
	bucketBreakdown?: BucketBreakdown;
	developerMetrics?: boolean;
	compact?: boolean;
}

// should always be the width of the screen and visually indicate where today is;
// missing checks should be unhealthy
function DeviceBarChart({
	points,
	deviceLabel,
	bucketBreakdown,
	developerMetrics,
	compact,
}: DeviceBarChartProps) {
	const firstBucket = points[0]?.bucket;
	const lastBucket = points[points.length - 1]?.bucket;
	const chartTemplateColumns =
		points.length > 0 ? `repeat(${points.length}, minmax(0, 1fr))` : undefined;
	const chartHeight = compact ? 24 : 40;
	const outageRanges = useMemo<UnresponsiveRange[]>(() => {
		if (!bucketBreakdown || points.length === 0) return [];
		const ranges: UnresponsiveRange[] = [];
		let currentStart = -1;
		for (let i = 0; i < points.length; i += 1) {
			const point = points[i];
			if (!point) continue;
			const breakdown = bucketBreakdown[point.bucket];
			// Show hatched overlay only for true inactivity buckets (no heartbeats observed).
			const isUnresponsive =
				Boolean(breakdown) &&
				(breakdown?.expectedChecks ?? 0) > 0 &&
				(breakdown?.observedChecks ?? 0) === 0;
			if (isUnresponsive && currentStart === -1) currentStart = i;
			if (!isUnresponsive && currentStart !== -1) {
				ranges.push({ start: currentStart, end: i - 1 });
				currentStart = -1;
			}
		}
		if (currentStart !== -1) {
			ranges.push({ start: currentStart, end: points.length - 1 });
		}
		return ranges;
	}, [bucketBreakdown, points]);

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
			<div className="relative">
				<div
					className={cn("grid min-w-0 items-end gap-px", !compact && "pb-1")}
					style={{ gridTemplateColumns: chartTemplateColumns }}
					role="img"
					aria-label={`Health timeline for ${deviceLabel}`}>
					{points.map((p) => {
						const status = getHealthStatus(p.value);
						const heightPx = Math.max(2, Math.round(p.value * chartHeight));
						const cfg = STATUS_CONFIG[status];
						const bucketLabel = formatEstDateTime(p.bucket);
						return (
							<div
								key={p.bucket}
								className="relative flex min-w-0 flex-col justify-end overflow-hidden"
								style={{ height: chartHeight }}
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
				{outageRanges.map((range, idx) => {
					const leftPct = (range.start / points.length) * 100;
					const widthPct = ((range.end - range.start + 1) / points.length) * 100;
					return (
						<div
							key={`${range.start}-${range.end}-${idx}`}
							className={cn(
								"pointer-events-none absolute inset-y-0 rounded-[2px] border border-destructive/60 bg-[repeating-linear-gradient(135deg,rgba(220,38,38,0.85),rgba(220,38,38,0.85)_2px,transparent_2px,transparent_4px)]",
								developerMetrics &&
								"bg-[repeating-linear-gradient(135deg,rgba(248,113,113,0.92),rgba(248,113,113,0.92)_2px,transparent_2px,transparent_4px)]",
							)}
							style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
							aria-hidden="true"
						/>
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
								<>
									<div
										className={cn(
											"mt-1",
											developerMetrics
												? "text-white/70"
												: "text-muted-foreground",
										)}
									>
										{breakdown.online} of {breakdown.total} checks healthy
									</div>
									<div
										className={cn(
											"mt-1",
											developerMetrics
												? "text-white/70"
												: "text-muted-foreground",
										)}
									>
										Observed {breakdown.observedChecks} of{" "}
										{breakdown.expectedChecks} expected heartbeat checks
									</div>
									{breakdown.isUnresponsive && (
										<div className="mt-1 text-destructive">
											Missed {breakdown.missedChecks} expected checks during
											this bucket
										</div>
									)}
								</>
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

			{!compact && firstBucket && lastBucket && (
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

// redundant
interface DeviceRowProps {
	deviceId: string;
	label: string;
	deviceType: string;
	lastSeen: string | null;
	points: ChartPoint[];
	bucketBreakdown?: BucketBreakdown;
	onOpenDetail: (deviceId: string, label: string) => void;
	onSelectRow: (deviceId: string, label: string) => void;
	selected?: boolean;
	developerMetrics?: boolean;
}

function DeviceRow({
	deviceId,
	label,
	deviceType,
	lastSeen,
	points,
	bucketBreakdown,
	onOpenDetail,
	onSelectRow,
	selected,
	developerMetrics,
}: DeviceRowProps) {
	const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
		};
	}, []);

	const handleClick = useCallback(() => {
		if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
		clickTimerRef.current = setTimeout(() => {
			onSelectRow(deviceId, label);
		}, 260);
	}, [deviceId, label, onSelectRow]);

	const handleDoubleClick = useCallback(() => {
		if (clickTimerRef.current) {
			clearTimeout(clickTimerRef.current);
			clickTimerRef.current = null;
		}
		onOpenDetail(deviceId, label);
	}, [deviceId, label, onOpenDetail]);

	const avgHealth =
		points.length > 0
			? points.reduce((sum, p) => sum + p.value, 0) / points.length
			: null;

	const worstValue =
		points.length > 0 ? Math.min(...points.map((p) => p.value)) : null;

	const overallStatus = getHealthStatus(avgHealth ?? 0);
	const worstStatus = getHealthStatus(worstValue ?? 0);
	const statusCfg = STATUS_CONFIG[overallStatus];
	const lastSeenState = getLastSeenState(lastSeen);

	return (
		<button
			type="button"
			className={cn(
				"space-y-2 rounded-lg w-full p-2 -m-2 transition-colors",
				selected && "border-primary/50",
				developerMetrics
					? "hover:border-primary/50 hover:bg-white/[0.04]"
					: "hover:border-border hover:bg-muted/20",
			)}
			onClick={handleClick}
			onDoubleClick={handleDoubleClick}
		>
			<div className="flex items-center gap-2 flex-wrap">
				<div
					className={cn(
						"text-sm font-medium text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded",
						developerMetrics
							? "text-white hover:text-white/90"
							: "text-foreground hover:text-primary",
					)}
				>
					{label}
				</div>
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
			<div
				className={cn(
					"flex flex-wrap items-center gap-x-2 gap-y-1 text-left text-xs",
					lastSeenState.isStale
						? "text-destructive"
						: developerMetrics
							? "text-white/60"
							: "text-muted-foreground",
				)}
			>
				<span>{lastSeenState.label}</span>
				<span
					className={
						lastSeenState.isStale
							? "text-destructive/80"
							: developerMetrics
								? "text-white/45"
								: "text-muted-foreground"
					}
				>
					{lastSeenState.detail}
				</span>
				{lastSeenState.isStale && (
					<span className="font-medium">
						Problem: device has not been heard from in more than a minute.
					</span>
				)}
			</div>
			<DeviceBarChart
				points={points}
				deviceLabel={label}
				bucketBreakdown={bucketBreakdown}
				developerMetrics={developerMetrics}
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
	const openModal = useModalStore((s) => s.openModal);
	const [selectedDevice, setSelectedDevice] = useState<{
		deviceId: string;
		label: string;
	} | null>(null);
	const healthGroupSize = useMemo(
		() => pickHealthGroupSize(startDate, endDate),
		[startDate, endDate],
	);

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
		[startDate, endDate, franchiseId, locationId, healthGroupSize],
	);

	const {
		data: healthData,
		loading: healthLoading,
		error: healthError,
	} = useMetric(healthParams);

	const selectedDeviceHealthChecksParams = useMemo<MetricRequestParams>(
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
		[
			franchiseId,
			locationId,
			selectedDevice,
			startDate,
			endDate,
			healthGroupSize,
		],
	);

	const {
		data: selectedDeviceChecksData,
		loading: selectedDeviceChecksLoading,
		error: selectedDeviceChecksError,
	} = useMetric(selectedDeviceHealthChecksParams);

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

	const handleSelectRow = useCallback((deviceId: string, label: string) => {
		setSelectedDevice((prev) =>
			prev?.deviceId === deviceId ? null : { deviceId, label },
		);
	}, []);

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

	const selectedCheckSeries =
		selectedDeviceChecksData?.result.kind === "multi_timeseries"
			? selectedDeviceChecksData.result.series
			: [];

	return (
		<div className="space-y-5">
			<div className="flex items-center justify-between flex-wrap gap-2">
				<HealthLegend developerMetrics={developerMetrics} />
			</div>

			<div className="space-y-5">
				{series.map((s) => {
					const meta = s.meta as {
						deviceType?: string;
						deviceId?: string | number;
						lastSeen?: string | null;
						bucketBreakdown?: BucketBreakdown;
					};
					const id = meta?.deviceId != null ? String(meta.deviceId) : s.seriesId;
					const isSelected = selectedDevice?.deviceId === id;
					return (
						<div key={s.seriesId} className="space-y-3">
							<DeviceRow
								deviceId={id}
								label={s.label}
								deviceType={meta?.deviceType ?? "device"}
								lastSeen={meta?.lastSeen ?? null}
								points={s.points}
								bucketBreakdown={meta?.bucketBreakdown}
								onOpenDetail={handleOpenDetail}
								onSelectRow={handleSelectRow}
								selected={isSelected}
								developerMetrics={developerMetrics}
							/>
							{isSelected && (
								<div className="space-y-3 pt-1">
									<div
										className={cn(
											"text-xs uppercase tracking-wide",
											developerMetrics ? "text-white/65" : "text-muted-foreground",
										)}
									>
										Per-check heartbeat timeline
									</div>
									{selectedDeviceChecksLoading && (
										<div
											className={cn(
												"text-sm",
												developerMetrics ? "text-white/70" : "text-muted-foreground",
											)}
										>
											Loading check timelines…
										</div>
									)}
									{!selectedDeviceChecksLoading && selectedDeviceChecksError && (
										<div className="text-sm text-destructive">
											{selectedDeviceChecksError}
										</div>
									)}
									{!selectedDeviceChecksLoading &&
										!selectedDeviceChecksError &&
										selectedCheckSeries.length === 0 && (
											<div
												className={cn(
													"text-sm",
													developerMetrics ? "text-white/70" : "text-muted-foreground",
												)}
											>
												No per-check heartbeat data for this device and date range.
											</div>
										)}
									{!selectedDeviceChecksLoading &&
										!selectedDeviceChecksError &&
										selectedCheckSeries.map((checkSeries) => (
											<div key={checkSeries.seriesId} className="space-y-1.5">
												<div
													className={cn(
														"text-xs font-medium",
														developerMetrics ? "text-white/85" : "text-foreground",
													)}
												>
													{checkSeries.label}
												</div>
												<DeviceBarChart
													points={checkSeries.points}
													deviceLabel={`${s.label} ${checkSeries.label}`}
													developerMetrics={developerMetrics}
													compact
												/>
											</div>
										))}
								</div>
							)}
						</div>
					);
				})}
			</div>
		</div>
	);
}
