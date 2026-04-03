"use client";

import { useMemo, useState, useCallback } from "react";
import {
	useMetric,
	type MetricRequestParams,
	POS_DEVICE_HEALTH_CHECKS,
	type PosDeviceHealthCheckKey,
} from "@zorgo";
import { DeviceHealthDrillTimelineRow } from "./DeviceHealthDrillTimelineRow";
import { DeviceHealthSummaryTile } from "./DeviceHealthSummaryTile";

type DetailTableRow = (string | number | boolean | null)[];

export type SyncCommandFamily = "printer_image" | "drawer_open";

export interface DeviceHealthDetailModalProps {
	deviceId: string;
	deviceLabel: string;
	franchiseId: number;
	locationId: number[];
	startDate: Date;
	endDate: Date;
}

/** Summary grid vs drill-down timeline (state machine). */
type ModalUiState =
	| { phase: "summary" }
	| {
			phase: "drill_sync";
			family: SyncCommandFamily;
			headerTitle: string;
	  }
	| {
			phase: "drill_periodic";
			checkKey: string;
			headerTitle: string;
	  };

function buildDetailParams(
	deviceId: string,
	startDate: Date,
	endDate: Date,
	franchiseId: number,
	locationId: number[],
	opts?: {
		syncCommandFamily?: SyncCommandFamily;
		periodicCheckKey?: string;
	},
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

function parseRows(data: unknown, rowKind: string): DetailTableRow[] {
	if (!data || typeof data !== "object") return [];
	const res = (data as { result?: unknown }).result;
	if (!res || typeof res !== "object") return [];
	const r = res as {
		kind?: string;
		columns?: { key: string }[];
		rows?: DetailTableRow[];
	};
	if (r.kind !== "table" || !Array.isArray(r.columns) || !Array.isArray(r.rows)) {
		return [];
	}
	const kindIdx = r.columns.findIndex((c) => c.key === "row_kind");
	if (kindIdx < 0) return [];
	return r.rows.filter((row) => String(row[kindIdx] ?? "") === rowKind);
}

function columnIndexByKey(columns: { key: string }[]): Record<string, number> {
	const out: Record<string, number> = {};
	for (let i = 0; i < columns.length; i++) {
		const column = columns[i];
		if (column) out[column.key] = i;
	}
	return out;
}

function periodicHeaderTitle(checkKey: string): string {
	const def = POS_DEVICE_HEALTH_CHECKS[checkKey as PosDeviceHealthCheckKey];
	return def?.label ?? checkKey;
}

function cellString(row: DetailTableRow, columnIndex: number): string {
	if (columnIndex < 0) return "";
	return String(row[columnIndex] ?? "");
}

export function DeviceHealthDetailModal({
	deviceId,
	deviceLabel,
	franchiseId,
	locationId,
	startDate,
	endDate,
}: DeviceHealthDetailModalProps) {
	const mainParams = useMemo(
		() =>
			buildDetailParams(
				deviceId,
				startDate,
				endDate,
				franchiseId,
				locationId,
			),
		[deviceId, startDate, endDate, franchiseId, locationId],
	);

	const [ui, setUi] = useState<ModalUiState>({ phase: "summary" });
	const [expandedDrillRows, setExpandedDrillRows] = useState<Record<string, boolean>>(
		{},
	);

	const toggleDrillRow = useCallback((key: string) => {
		setExpandedDrillRows((s) => ({ ...s, [key]: !s[key] }));
	}, []);

	const goSummary = useCallback(() => {
		setUi({ phase: "summary" });
		setExpandedDrillRows({});
	}, []);

	const drillParams = useMemo((): MetricRequestParams | null => {
		if (ui.phase === "summary") return null;
		if (ui.phase === "drill_sync") {
			return buildDetailParams(deviceId, startDate, endDate, franchiseId, locationId, {
				syncCommandFamily: ui.family,
			});
		}
		return buildDetailParams(deviceId, startDate, endDate, franchiseId, locationId, {
			periodicCheckKey: ui.checkKey,
		});
	}, [ui, deviceId, startDate, endDate, franchiseId, locationId]);

	const { data: mainData, loading: mainLoading, error: mainError } =
		useMetric(mainParams);
	const {
		data: drillData,
		loading: drillLoading,
		error: drillError,
	} = useMetric(drillParams);

	const syncSummaryRows = useMemo(
		() => (mainData ? parseRows(mainData, "sync_command_summary") : []),
		[mainData],
	);
	const periodicRows = useMemo(
		() => (mainData ? parseRows(mainData, "periodic_latest") : []),
		[mainData],
	);

	const mainColumns =
		mainData?.result.kind === "table" ? mainData.result.columns : [];
	const drillColumns =
		drillData?.result.kind === "table" ? drillData.result.columns : [];

	const mainColumnIndex = useMemo(
		() => columnIndexByKey(mainColumns),
		[mainColumns],
	);
	const drillColumnIndex = useMemo(
		() => columnIndexByKey(drillColumns),
		[drillColumns],
	);

	const drillRowKind =
		ui.phase === "drill_sync"
			? "sync_history"
			: ui.phase === "drill_periodic"
				? "periodic_history"
				: null;

	const drillTableRows = useMemo(() => {
		if (!drillRowKind || !drillData) return [];
		return parseRows(drillData, drillRowKind);
	}, [drillData, drillRowKind]);

	const periodicSorted = useMemo(() => {
		const checkKeyColumn = mainColumnIndex.check_key ?? -1;
		if (checkKeyColumn < 0) return [...periodicRows];
		return [...periodicRows].sort((a, b) =>
			cellString(a, checkKeyColumn).localeCompare(cellString(b, checkKeyColumn)),
		);
	}, [periodicRows, mainColumnIndex]);

	const openSyncDrill = (family: SyncCommandFamily, headerTitle: string) => {
		setUi({ phase: "drill_sync", family, headerTitle });
		setExpandedDrillRows({});
	};

	const openPeriodicDrill = (checkKey: string) => {
		if (!checkKey) return;
		setUi({
			phase: "drill_periodic",
			checkKey,
			headerTitle: periodicHeaderTitle(checkKey),
		});
		setExpandedDrillRows({});
	};

	const mainTimestampCol = mainColumnIndex.timestamp ?? -1;
	const mainTitleCol = mainColumnIndex.title ?? -1;
	const mainSummaryCol = mainColumnIndex.summary ?? -1;
	const mainResultCol = mainColumnIndex.result_or_status ?? -1;
	const mainCommandFamilyCol = mainColumnIndex.command_family ?? -1;
	const mainCheckKeyCol = mainColumnIndex.check_key ?? -1;

	const drillTimestampCol = drillColumnIndex.timestamp ?? -1;
	const drillTitleCol = drillColumnIndex.title ?? -1;
	const drillSummaryCol = drillColumnIndex.summary ?? -1;
	const drillSignalKeyCol = drillColumnIndex.signal_key ?? -1;
	const drillResultCol = drillColumnIndex.result_or_status ?? -1;
	const drillPropertiesCol = drillColumnIndex.properties ?? -1;

	const renderSummary = () => (
		<>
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
						<ul className="grid gap-2 sm:grid-cols-2">
							{syncSummaryRows.map((row, index) => {
								const commandFamily = String(
									row[mainCommandFamilyCol] ?? "",
								) as SyncCommandFamily;
								const resultOrStatus = cellString(row, mainResultCol);
								const rowKey = `syn-sum-${index}`;
								const canDrill =
									commandFamily === "printer_image" ||
									commandFamily === "drawer_open";
								return (
									<li key={rowKey}>
										<DeviceHealthSummaryTile
											interactionVariant={
												canDrill ? "sync_drillable" : "sync_static"
											}
											badgeContext="sync_summary"
											resultLabel={resultOrStatus}
											hideBadgeWhenEmpty
											timestampIso={cellString(row, mainTimestampCol)}
											title={cellString(row, mainTitleCol)}
											subtitle={cellString(row, mainSummaryCol)}
											subtitleAlways
											onClick={
												canDrill
													? () =>
															openSyncDrill(
																commandFamily,
																cellString(row, mainTitleCol),
															)
													: undefined
											}
										/>
									</li>
								);
							})}
						</ul>
					</section>

					<section className="space-y-2 border-t border-white/15 pt-4">
						<h4 className="text-sm font-semibold">Latest periodic checks</h4>
						{periodicSorted.length === 0 ? (
							<p className="text-xs text-white/65">
								No periodic health checks in this period.
							</p>
						) : (
							<ul className="grid gap-2 sm:grid-cols-2">
								{periodicSorted.map((row, index) => {
									const checkKey = cellString(row, mainCheckKeyCol);
									const status = cellString(row, mainResultCol);
									const rowKey = `per-${index}`;
									return (
										<li key={rowKey}>
											<DeviceHealthSummaryTile
												interactionVariant={
													checkKey ? "periodic_drillable" : "periodic_disabled"
												}
												badgeContext="periodic_summary"
												resultLabel={status}
												timestampIso={cellString(row, mainTimestampCol)}
												title={cellString(row, mainTitleCol)}
												subtitle={
													row[mainSummaryCol] ?
														cellString(row, mainSummaryCol)
													:	null
												}
												titleLineClamp2
												onClick={
													checkKey ?
														() => openPeriodicDrill(checkKey)
													:	undefined
												}
											/>
										</li>
									);
								})}
							</ul>
						)}
					</section>
				</>
			)}
		</>
	);

	const renderDrill = () => {
		if (ui.phase === "summary") return null;
		const headerTitle = ui.headerTitle;

		return (
			<>
				<div className="flex flex-col gap-2">
					<button
						type="button"
						onClick={goSummary}
						className="text-xs text-white/65 hover:text-white w-fit -ml-1 px-1 py-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/25"
					>
						← Back to summary
					</button>
					<h1 className="text-2xl font-semibold pr-4">{headerTitle}</h1>
					<p className="text-sm text-white/60">
						{deviceLabel} · Device ID {deviceId}
					</p>
				</div>

				{drillLoading && (
					<p className="text-sm text-white/70">Loading history…</p>
				)}
				{drillError && <p className="text-sm text-destructive">{drillError}</p>}

				{!drillLoading && !drillError && drillTableRows.length === 0 && (
					<p className="text-xs text-white/65">
						No events for this item in the selected period.
					</p>
				)}

				{!drillLoading && !drillError && drillTableRows.length > 0 && (
					<ul className="space-y-2 max-h-[min(60vh,520px)] overflow-y-auto thin-h-scroll pr-1">
						{drillTableRows.map((row, index) => {
							const resultOrStatus = cellString(row, drillResultCol);
							const rowKey = `drill-${index}`;
							const expanded = !!expandedDrillRows[rowKey];
							const titleText = cellString(row, drillTitleCol);
							const signalText = cellString(row, drillSignalKeyCol);
							const showSignal =
								ui.phase === "drill_sync" &&
								Boolean(signalText) &&
								signalText !== titleText;
							return (
								<DeviceHealthDrillTimelineRow
									key={rowKey}
									resultLabel={resultOrStatus}
									timestampIso={cellString(row, drillTimestampCol)}
									titleDisplay={titleText || signalText || "—"}
									summary={
										row[drillSummaryCol] ?
											cellString(row, drillSummaryCol)
										:	null
									}
									showSignal={showSignal}
									signalText={signalText}
									expanded={expanded}
									onToggle={() => toggleDrillRow(rowKey)}
									propertiesColumnIndex={drillPropertiesCol}
									row={row}
								/>
							);
						})}
					</ul>
				)}
			</>
		);
	};

	return (
		<div className="flex flex-col gap-5 max-h-[75vh] overflow-y-auto pr-1 text-white">
			{ui.phase === "summary" ? renderSummary() : renderDrill()}
		</div>
	);
}
