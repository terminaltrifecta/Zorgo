"use client";

import { useMemo, useState } from "react";
import { useMetric, type MetricRequestParams } from "@zorgo";
import { cn } from "@/lib/utils";
import { formatEstDateTime } from "@/lib/devMetricsUi";

type Row = (string | number | boolean | null)[];

interface DeviceHealthBucketModalProps {
	deviceId: string;
	deviceLabel: string;
	franchiseId: number;
	locationId: number[];
	startDate: Date;
	endDate: Date;
	groupSize: MetricRequestParams["groupSize"];
	bucketStart: string;
}

function colIndex(columns: { key: string }[], key: string): number {
	return columns.findIndex((column) => column.key === key);
}

function rowValue(row: Row, columns: { key: string }[], key: string): string {
	const idx = colIndex(columns, key);
	return idx >= 0 ? String(row[idx] ?? "") : "";
}

function formatProperties(raw: unknown): string {
	if (!raw) return "";
	if (typeof raw !== "string") return JSON.stringify(raw, null, 2);
	try {
		return JSON.stringify(JSON.parse(raw), null, 2);
	} catch {
		return raw;
	}
}

function badgeClass(status: string): string {
	switch (status) {
		case "healthy":
		case "success":
		case "recovered":
			return "bg-success/15 text-success";
		case "started":
			return "bg-sky-400/15 text-sky-300";
		case "missed":
		case "failure":
		case "timeout":
		case "disconnected":
		case "unhealthy":
			return "bg-destructive/10 text-destructive";
		case "degraded":
			return "bg-warning/15 text-warning";
		default:
			return "bg-white/10 text-white/70";
	}
}

function DetailCard({
	row,
	columns,
	expanded,
	onToggle,
}: {
	row: Row;
	columns: { key: string }[];
	expanded: boolean;
	onToggle: () => void;
}) {
	const timestamp = rowValue(row, columns, "timestamp");
	const title = rowValue(row, columns, "title");
	const summary = rowValue(row, columns, "summary");
	const status = rowValue(row, columns, "status_or_result");
	const properties = rowValue(row, columns, "properties");

	return (
		<li>
			<button
				type="button"
				onClick={onToggle}
				className="w-full rounded-lg border border-white/15 p-3 text-left transition-colors hover:border-white/30 hover:bg-white/[0.06]"
			>
				<div className="flex flex-wrap items-start justify-between gap-2">
					<div className="flex items-center gap-2 min-w-0">
						<span className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase", badgeClass(status))}>
							{status || "—"}
						</span>
						<span className="text-[10px] text-white/45 uppercase tracking-wide">
							{expanded ? "▼" : "▶"}
						</span>
					</div>
					<span className="text-[10px] text-white/60 whitespace-nowrap">
						{timestamp ? formatEstDateTime(timestamp, true) : "—"}
					</span>
				</div>
				<p className="mt-1.5 text-sm font-medium">{title}</p>
				{summary && <p className="mt-0.5 text-xs text-white/65">{summary}</p>}
			</button>
			{expanded && (
				<pre className="mt-1 max-h-56 overflow-auto rounded-md border border-white/10 bg-white/[0.08] p-3 text-[10px] text-white/90 whitespace-pre-wrap break-all">
					{formatProperties(properties)}
				</pre>
			)}
		</li>
	);
}

export function DeviceHealthBucketModal({
	deviceId,
	deviceLabel,
	franchiseId,
	locationId,
	startDate,
	endDate,
	groupSize,
	bucketStart,
}: DeviceHealthBucketModalProps) {
	const [expanded, setExpanded] = useState<Record<string, boolean>>({});

	const params = useMemo<MetricRequestParams>(
		() => ({
			metricId: "device_health_bucket_detail",
			franchiseId,
			locationId: locationId.length ? locationId : undefined,
			deviceId,
			bucketStart,
			startDate: startDate.toISOString(),
			endDate: endDate.toISOString(),
			groupSize,
			comparison: "none",
			timezone: "UTC",
			page: 1,
			pageSize: 300,
		}),
		[franchiseId, locationId, deviceId, bucketStart, startDate, endDate, groupSize],
	);

	const { data, loading, error } = useMetric(params);

	if (loading) {
		return <div className="text-sm text-white/70">Loading bucket detail…</div>;
	}

	if (error || !data || data.result.kind !== "table") {
		return <div className="text-sm text-destructive">{error || "Bucket detail unavailable."}</div>;
	}

	const { columns, rows } = data.result;
	const summaryRow = rows.find((row) => rowValue(row, columns, "row_kind") === "bucket_summary");
	const periodicRows = rows.filter((row) => rowValue(row, columns, "row_kind") === "periodic_check");
	const syncRows = rows.filter((row) => rowValue(row, columns, "row_kind") === "sync_event");

	return (
		<div className="flex max-h-[70vh] flex-col gap-4 overflow-hidden text-white">
			<div className="space-y-2">
				<h3 className="text-base font-semibold">{deviceLabel}</h3>
				<p className="text-sm text-white/70">{formatEstDateTime(bucketStart, true)}</p>
				{summaryRow && (
					<div className="rounded-lg border border-white/15 bg-white/[0.04] p-3 text-sm text-white/85">
						{rowValue(summaryRow, columns, "summary")}
					</div>
				)}
			</div>

			<div className="grid min-h-0 gap-4 lg:grid-cols-2">
				<div className="min-h-0 space-y-2">
					<div className="text-xs uppercase tracking-wide text-white/65">Heartbeat checks</div>
					<div className="max-h-[48vh] space-y-2 overflow-y-auto pr-1">
						{periodicRows.length === 0 && (
							<div className="text-sm text-white/65">No heartbeat checks in this bucket.</div>
						)}
						<ul className="space-y-2">
							{periodicRows.map((row, index) => {
								const key = `periodic-${index}-${rowValue(row, columns, "check_key")}`;
								return (
									<DetailCard
										key={key}
										row={row}
										columns={columns}
										expanded={Boolean(expanded[key])}
										onToggle={() => setExpanded((state) => ({ ...state, [key]: !state[key] }))}
									/>
								);
							})}
						</ul>
					</div>
				</div>

				<div className="min-h-0 space-y-2">
					<div className="text-xs uppercase tracking-wide text-white/65">Sync events</div>
					<div className="max-h-[48vh] space-y-2 overflow-y-auto pr-1">
						{syncRows.length === 0 && (
							<div className="text-sm text-white/65">No sync events in this bucket.</div>
						)}
						<ul className="space-y-2">
							{syncRows.map((row, index) => {
								const key = `sync-${index}-${rowValue(row, columns, "signal_key")}`;
								return (
									<DetailCard
										key={key}
										row={row}
										columns={columns}
										expanded={Boolean(expanded[key])}
										onToggle={() => setExpanded((state) => ({ ...state, [key]: !state[key] }))}
									/>
								);
							})}
						</ul>
					</div>
				</div>
			</div>
		</div>
	);
}
