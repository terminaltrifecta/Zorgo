"use client";

import { useMemo, useState, useCallback } from "react";
import {
	useMetric,
	type MetricRequestParams,
	POS_DEVICE_HEALTH_CHECKS,
	type PosDeviceHealthCheckKey,
} from "@zorgo";
import { formatEstDateTime } from "@/lib/devMetricsUi";

type Row = (string | number | boolean | null)[];

export type SyncCommandFamily = "printer_image" | "drawer_open";

export interface DeviceHealthDetailModalProps {
	deviceId: string;
	deviceLabel: string;
	franchiseId: number;
	locationId: number[];
	startDate: Date;
	endDate: Date;
}

type ModalUiState =
	| { phase: "summary" }
	| { phase: "drill_sync"; family: SyncCommandFamily; headerTitle: string }
	| { phase: "drill_periodic"; checkKey: string; headerTitle: string };

// ── Helpers ───────────────────────────────────────────────────────────────────

const BADGE_BASE = "text-[10px] font-semibold uppercase shrink-0 rounded px-1.5 py-0.5";

function badgeClass(result: string, context: "sync_summary" | "periodic_summary" | "drill"): string {
	const bad = result === "failure" || result === "timeout" || result === "disconnected";
	if (context === "periodic_summary")
		return `${BADGE_BASE} ${result === "healthy" ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive"}`;
	const good =
		result === "success" ||
		result === "recovered" ||
		(context === "drill" && (result === "started" || result === "healthy"));
	return `${BADGE_BASE} ${good ? "bg-success/15 text-success" : bad ? "bg-destructive/10 text-destructive" : "bg-white/15 text-white/80"}`;
}

/** Build a column-key → index map from a table result's columns array. */
function colMap(columns: { key: string }[]): Partial<Record<string, number>> {
	return Object.fromEntries(columns.map((c, i) => [c.key, i]));
}

/** Extract rows filtered by row_kind from a raw table result. */
function tableRows(result: unknown, rowKind: string): Row[] {
	if (!result || typeof result !== "object") return [];
	const r = result as { kind?: string; columns?: { key: string }[]; rows?: Row[] };
	if (r.kind !== "table" || !Array.isArray(r.columns) || !Array.isArray(r.rows)) return [];
	const ki = r.columns.findIndex((c) => c.key === "row_kind");
	return ki < 0 ? [] : r.rows.filter((row) => String(row[ki] ?? "") === rowKind);
}

function formatProperties(raw: unknown): string {
	if (!raw) return "";
	if (typeof raw !== "string") return JSON.stringify(raw, null, 2);
	try { return JSON.stringify(JSON.parse(raw), null, 2); } catch { return raw; }
}

function buildDetailParams(
	deviceId: string,
	startDate: Date,
	endDate: Date,
	franchiseId: number,
	locationId: number[],
	opts?: { syncCommandFamily?: SyncCommandFamily; periodicCheckKey?: string },
): MetricRequestParams {
	return {
		metricId: "device_health_device_detail",
		franchiseId,
		locationId: locationId.length ? locationId : undefined,
		deviceId,
		syncCommandFamily: opts?.syncCommandFamily,
		periodicCheckKey: opts?.periodicCheckKey,
		startDate: startDate.toISOString(),
		endDate: endDate.toISOString(),
		groupSize: "hour",
		comparison: "none",
		timezone: "UTC",
		page: 1,
		pageSize: 120,
	};
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function SummaryTile({
	badgeContext,
	resultLabel,
	hideBadgeWhenEmpty,
	timestampIso,
	title,
	subtitle,
	subtitleAlways,
	titleLineClamp2,
	onClick,
}: {
	badgeContext: "sync_summary" | "periodic_summary";
	resultLabel: string;
	hideBadgeWhenEmpty?: boolean;
	timestampIso: string;
	title: string;
	subtitle: string | null;
	subtitleAlways?: boolean;
	titleLineClamp2?: boolean;
	onClick?: () => void;
}) {
	const showBadge = !(hideBadgeWhenEmpty && !resultLabel);
	const badgeText = badgeContext === "periodic_summary" ? (resultLabel || "—") : resultLabel;
	return (
		<button
			type="button"
			onClick={onClick}
			className="h-full w-full flex flex-col rounded-lg border border-white/15 p-3 text-sm text-left transition-colors cursor-pointer hover:border-white/30 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
		>
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div className="flex flex-wrap items-center gap-2 min-w-0">
					{showBadge && badgeText && (
						<span className={badgeClass(resultLabel, badgeContext)}>{badgeText}</span>
					)}
				</div>
				<span className="text-[10px] text-white/60 whitespace-nowrap">
					{formatEstDateTime(timestampIso, true)}
				</span>
			</div>
			<p className={`font-medium mt-1.5 ${titleLineClamp2 ? "line-clamp-2" : ""}`}>{title}</p>
			{subtitleAlways ? (
				<p className="text-xs text-white/65 mt-0.5 line-clamp-3">{subtitle ?? ""}</p>
			) : subtitle ? (
				<p className="text-xs text-white/65 mt-0.5 line-clamp-3">{subtitle}</p>
			) : null}
			<span className="flex-1 min-h-0" aria-hidden />
		</button>
	);
}

function DrillRow({
	resultLabel,
	timestampIso,
	titleDisplay,
	summary,
	showSignal,
	signalText,
	expanded,
	onToggle,
	propertiesRaw,
}: {
	resultLabel: string;
	timestampIso: string;
	titleDisplay: string;
	summary: string | null;
	showSignal: boolean;
	signalText: string;
	expanded: boolean;
	onToggle: () => void;
	propertiesRaw: unknown;
}) {
	return (
		<li>
			<button
				type="button"
				onClick={onToggle}
				className="w-full rounded-lg border border-white/15 p-3 text-sm text-left cursor-pointer hover:border-white/30 hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
			>
				<div className="flex flex-wrap items-start justify-between gap-2">
					<div className="flex flex-wrap items-center gap-2 min-w-0">
						<span className={badgeClass(resultLabel, "drill")}>{resultLabel || "—"}</span>
						<span className="text-[10px] text-white/45 uppercase tracking-wide">
							{expanded ? "▼" : "▶"}
						</span>
					</div>
					<span className="text-[10px] text-white/60 whitespace-nowrap">
						{formatEstDateTime(timestampIso, true)}
					</span>
				</div>
				<p className="font-medium mt-1.5 line-clamp-2">{titleDisplay}</p>
				{summary && <p className="text-xs text-white/65 mt-0.5 line-clamp-3">{summary}</p>}
				{showSignal && <p className="text-[10px] text-white/50 font-mono mt-1 break-all">{signalText}</p>}
			</button>
			{expanded && (
				<pre className="mt-1 text-[10px] bg-white/[0.08] rounded-md p-2 overflow-x-auto font-mono whitespace-pre-wrap break-all max-h-48 overflow-y-auto text-white/90 border border-white/10">
					{formatProperties(propertiesRaw)}
				</pre>
			)}
		</li>
	);
}

// ── Main component ─────────────────────────────────────────────────────────────

export function DeviceHealthDetailModal({
	deviceId,
	deviceLabel,
	franchiseId,
	locationId,
	startDate,
	endDate,
}: DeviceHealthDetailModalProps) {
	const [ui, setUi] = useState<ModalUiState>({ phase: "summary" });
	const [expandedDrillRows, setExpandedDrillRows] = useState<Record<string, boolean>>({});

	const toggleDrillRow = useCallback((key: string) => {
		setExpandedDrillRows((s) => ({ ...s, [key]: !s[key] }));
	}, []);

	const goSummary = useCallback(() => {
		setUi({ phase: "summary" });
		setExpandedDrillRows({});
	}, []);

	const mainParams = useMemo(
		() => buildDetailParams(deviceId, startDate, endDate, franchiseId, locationId),
		[deviceId, startDate, endDate, franchiseId, locationId],
	);

	const drillParams = useMemo((): MetricRequestParams | null => {
		if (ui.phase === "summary") return null;
		if (ui.phase === "drill_sync")
			return buildDetailParams(deviceId, startDate, endDate, franchiseId, locationId, { syncCommandFamily: ui.family });
		return buildDetailParams(deviceId, startDate, endDate, franchiseId, locationId, { periodicCheckKey: ui.checkKey });
	}, [ui, deviceId, startDate, endDate, franchiseId, locationId]);

	const { data: mainData, loading: mainLoading, error: mainError } = useMetric(mainParams);
	const { data: drillData, loading: drillLoading, error: drillError } = useMetric(drillParams);

	const mainIdx = useMemo(
		() => colMap(mainData?.result.kind === "table" ? mainData.result.columns : []),
		[mainData],
	);
	const drillIdx = useMemo(
		() => colMap(drillData?.result.kind === "table" ? drillData.result.columns : []),
		[drillData],
	);

	const syncSummaryRows = useMemo(() => tableRows(mainData?.result, "sync_command_summary"), [mainData]);
	const periodicRows = useMemo(() => {
		const rows = tableRows(mainData?.result, "periodic_latest");
		const ki = mainIdx.check_key ?? -1;
		return ki < 0 ? rows : [...rows].sort((a, b) => String(a[ki] ?? "").localeCompare(String(b[ki] ?? "")));
	}, [mainData, mainIdx]);

	const drillRowKind = ui.phase === "drill_sync" ? "sync_history" : ui.phase === "drill_periodic" ? "periodic_history" : null;
	const drillTableRows = useMemo(
		() => (drillRowKind ? tableRows(drillData?.result, drillRowKind) : []),
		[drillData, drillRowKind],
	);

	/** Safe cell string: returns "" for missing columns or null values. */
	const s = (row: Row, key: string, idx: Partial<Record<string, number>>) => {
		const i = idx[key] ?? -1;
		return String(row[i] ?? "");
	};

	const openSyncDrill = (family: SyncCommandFamily, headerTitle: string) => {
		setUi({ phase: "drill_sync", family, headerTitle });
		setExpandedDrillRows({});
	};

	const openPeriodicDrill = (checkKey: string) => {
		if (!checkKey) return;
		setUi({
			phase: "drill_periodic",
			checkKey,
			headerTitle: POS_DEVICE_HEALTH_CHECKS[checkKey as PosDeviceHealthCheckKey]?.label ?? checkKey,
		});
		setExpandedDrillRows({});
	};

	// ── Summary view ────────────────────────────────────────────────────────────

	if (ui.phase === "summary") return (
		<div className="flex flex-col gap-5 max-h-[75vh] overflow-y-auto pr-1 text-white">
			<div>
				<h1 className="text-2xl font-semibold">{deviceLabel} Health Summary</h1>
				<h2>Device ID {deviceId}</h2>
			</div>

			{mainLoading && <p className="text-sm text-white/70">Loading detail…</p>}
			{mainError && <p className="text-sm text-destructive">{mainError}</p>}

			{!mainLoading && !mainError && mainData?.result.kind === "table" && (
				<>
					<section className="space-y-2">
						<h4 className="text-sm font-semibold">Synchronous commands</h4>
						<ul className="grid items-stretch gap-2 sm:grid-cols-2">
							{syncSummaryRows.map((row, i) => (
								<li key={i} className="h-full min-h-0">
									<SummaryTile
										badgeContext="sync_summary"
										resultLabel={s(row, "result_or_status", mainIdx)}
										hideBadgeWhenEmpty
										timestampIso={s(row, "timestamp", mainIdx)}
										title={s(row, "title", mainIdx)}
										subtitle={s(row, "summary", mainIdx)}
										subtitleAlways
										onClick={() => openSyncDrill(
											s(row, "command_family", mainIdx) as SyncCommandFamily,
											s(row, "title", mainIdx),
										)}
									/>
								</li>
							))}
						</ul>
					</section>

					<section className="space-y-2 border-t border-white/15 pt-4">
						<h4 className="text-sm font-semibold">Latest periodic checks</h4>
						{periodicRows.length === 0 ? (
							<p className="text-xs text-white/65">No periodic health checks in this period.</p>
						) : (
							<ul className="grid items-stretch gap-2 sm:grid-cols-2">
								{periodicRows.map((row, i) => {
									const checkKey = s(row, "check_key", mainIdx);
									return (
										<li key={i} className="h-full min-h-0">
											<SummaryTile
												badgeContext="periodic_summary"
												resultLabel={s(row, "result_or_status", mainIdx)}
												timestampIso={s(row, "timestamp", mainIdx)}
												title={s(row, "title", mainIdx)}
												subtitle={s(row, "summary", mainIdx) || null}
												titleLineClamp2
												onClick={checkKey ? () => openPeriodicDrill(checkKey) : undefined}
											/>
										</li>
									);
								})}
							</ul>
						)}
					</section>
				</>
			)}
		</div>
	);

	// ── Drill view ──────────────────────────────────────────────────────────────

	return (
		<div className="flex flex-col gap-5 max-h-[75vh] overflow-y-auto pr-1 text-white">
			<div className="flex flex-col gap-2">
				<button
					type="button"
					onClick={goSummary}
					className="text-xs text-white/65 hover:text-white w-fit -ml-1 px-1 py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
				>
					← Back to summary
				</button>
				<h1 className="text-2xl font-semibold pr-4">{ui.headerTitle}</h1>
				<p className="text-sm text-white/60">{deviceLabel} · Device ID {deviceId}</p>
			</div>

			{drillLoading && <p className="text-sm text-white/70">Loading history…</p>}
			{drillError && <p className="text-sm text-destructive">{drillError}</p>}

			{!drillLoading && !drillError && drillTableRows.length === 0 && (
				<p className="text-xs text-white/65">No events for this item in the selected period.</p>
			)}

			{!drillLoading && !drillError && drillTableRows.length > 0 && (
				<ul className="space-y-2 max-h-[min(60vh,520px)] overflow-y-auto thin-h-scroll pr-1">
					{drillTableRows.map((row, i) => {
						const rowKey = `drill-${i}`;
						const titleText = s(row, "title", drillIdx);
						const signalText = s(row, "signal_key", drillIdx);
						return (
							<DrillRow
								key={rowKey}
								resultLabel={s(row, "result_or_status", drillIdx)}
								timestampIso={s(row, "timestamp", drillIdx)}
								titleDisplay={titleText || signalText || "—"}
								summary={s(row, "summary", drillIdx) || null}
								showSignal={ui.phase === "drill_sync" && Boolean(signalText) && signalText !== titleText}
								signalText={signalText}
								expanded={!!expandedDrillRows[rowKey]}
								onToggle={() => toggleDrillRow(rowKey)}
								propertiesRaw={row[drillIdx.properties ?? -1]}
							/>
						);
					})}
				</ul>
			)}
		</div>
	);
}
