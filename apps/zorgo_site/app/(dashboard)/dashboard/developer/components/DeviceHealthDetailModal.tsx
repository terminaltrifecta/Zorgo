"use client";

import { useMemo, useState, useCallback } from "react";
import { useMetric } from "@zorgo";
import type { MetricRequestParams } from "@zorgo";
import { formatEstDateTime } from "../devMetricsUi";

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

function buildDetailParams(
	deviceId: string,
	startDate: Date,
	endDate: Date,
	franchiseId: number,
	locationId: number[],
	syncCommandFamily?: SyncCommandFamily,
): MetricRequestParams {
	return {
		metricId: "device_health_device_detail",
		franchiseId,
		locationId: locationId.length ? locationId : undefined,
		deviceId,
		syncCommandFamily,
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

function colIdx(columns: { key: string }[], key: string): number {
	return columns.findIndex((c) => c.key === key);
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

	const [openFamily, setOpenFamily] = useState<SyncCommandFamily | null>(null);
	const [expanded, setExpanded] = useState<Record<string, boolean>>({});
	const toggle = useCallback((key: string) => {
		setExpanded((s) => ({ ...s, [key]: !s[key] }));
	}, []);

	const historyParams = useMemo(
		() =>
			openFamily
				? buildDetailParams(
						deviceId,
						startDate,
						endDate,
						franchiseId,
						locationId,
						openFamily,
					)
				: null,
		[openFamily, deviceId, startDate, endDate, franchiseId, locationId],
	);

	const { data: mainData, loading: mainLoading, error: mainError } =
		useMetric(mainParams);
	const {
		data: historyData,
		loading: historyLoading,
		error: historyError,
	} = useMetric(historyParams);

	const syncSummaryRows = useMemo(
		() => (mainData ? parseRows(mainData, "sync_command_summary") : []),
		[mainData],
	);
	const periodicRows = useMemo(
		() => (mainData ? parseRows(mainData, "periodic_latest") : []),
		[mainData],
	);
	const historyRows = useMemo(
		() => (historyData ? parseRows(historyData, "sync_history") : []),
		[historyData],
	);

	const mainColumns = useMemo(
		() =>
			mainData?.result.kind === "table" ? mainData.result.columns : [],
		[mainData],
	);
	const historyColumns = useMemo(
		() =>
			historyData?.result.kind === "table" ? historyData.result.columns : [],
		[historyData],
	);

	const m = (key: string) => colIdx(mainColumns, key);
	const h = (key: string) => colIdx(historyColumns, key);

	const periodicSorted = useMemo(() => {
		const ck = colIdx(mainColumns, "check_key");
		return [...periodicRows].sort((a, b) =>
			String(a[ck] ?? "").localeCompare(String(b[ck] ?? "")),
		);
	}, [periodicRows, mainColumns]);

	const handleCardClick = (family: SyncCommandFamily) => {
		setOpenFamily((prev) => (prev === family ? null : family));
		setExpanded({});
	};

	return (
		<div className="flex flex-col gap-5 max-h-[75vh] overflow-y-auto pr-1 text-white">
			<div>
				<h3 className="text-lg font-semibold">Device health detail</h3>
				<p className="text-sm text-white/70 mt-1">
					<span className="font-medium text-white">{deviceLabel}</span>
					<span className="mx-2 text-white/35">·</span>
					<code className="text-xs bg-white/10 text-white/90 px-1.5 py-0.5 rounded">
						{deviceId}
					</code>
				</p>
				<p className="text-xs text-white/65 mt-2">
					Click a synchronous command card to see every signal in the selected
					date range. Periodic checks below show the latest heartbeat per check.
				</p>
			</div>

			{mainLoading && (
				<p className="text-sm text-white/70">Loading detail…</p>
			)}
			{mainError && <p className="text-sm text-destructive">{mainError}</p>}

			{!mainLoading && !mainError && mainData?.result.kind === "table" && (
				<>
					<section className="space-y-2">
						<h4 className="text-sm font-semibold">Synchronous commands</h4>
						<ul className="grid gap-2 sm:grid-cols-2">
							{syncSummaryRows.map((row, i) => {
								const fam = String(row[m("command_family")] ?? "") as SyncCommandFamily;
								const ts = m("timestamp");
								const title = m("title");
								const summary = m("summary");
								const rs = m("result_or_status");
								const props = m("properties");
								const result = String(row[rs] ?? "");
								const isOpen = openFamily === fam;
								const rowKey = `syn-sum-${i}`;
								const bad =
									result === "failure" ||
									result === "timeout" ||
									result === "disconnected";
								return (
									<li
										key={rowKey}
										className="rounded-lg border border-white/15 p-3 text-sm"
									>
										<button
											type="button"
											className="w-full text-left"
											onClick={() =>
												fam === "printer_image" || fam === "drawer_open"
													? handleCardClick(fam)
													: undefined
											}
										>
											<div className="flex flex-wrap items-start justify-between gap-2">
												<div className="flex flex-wrap items-center gap-2 min-w-0">
													{result && (
														<span
															className={`text-[10px] font-semibold uppercase shrink-0 rounded px-1.5 py-0.5 ${
																result === "success" || result === "recovered"
																	? "bg-success/15 text-success"
																	: bad
																		? "bg-destructive/10 text-destructive"
																		: "bg-white/15 text-white/80"
															}`}
														>
															{result}
														</span>
													)}
												</div>
												<span className="text-[10px] text-white/60 whitespace-nowrap">
													{formatEstDateTime(String(row[ts] ?? ""), true)}
												</span>
											</div>
											<p className="font-medium mt-1.5">
												{String(row[title] ?? "")}
											</p>
											<p className="text-xs text-white/65 mt-0.5 line-clamp-3">
												{String(row[summary] ?? "")}
											</p>
											<p className="text-xs text-sky-300 mt-2">
												{isOpen ? "Hide history ↑" : "Show all results in range →"}
											</p>
										</button>
										<button
											type="button"
											className="text-xs text-white/60 mt-1 hover:text-white"
											onClick={() => toggle(rowKey)}
										>
											{expanded[rowKey] ? "Hide snapshot JSON" : "Snapshot JSON"}
										</button>
										{expanded[rowKey] && (
											<pre className="mt-2 text-[10px] bg-white/[0.08] rounded-md p-2 overflow-x-auto font-mono whitespace-pre-wrap break-all max-h-32 overflow-y-auto text-white/90">
												{(() => {
													const raw = row[props];
													if (typeof raw !== "string") {
														return JSON.stringify(raw ?? {}, null, 2);
													}
													try {
														return JSON.stringify(JSON.parse(raw), null, 2);
													} catch {
														return raw;
													}
												})()}
											</pre>
										)}
									</li>
								);
							})}
						</ul>
					</section>

					{openFamily && (
						<section className="space-y-2 border-t border-white/15 pt-4">
							<div className="flex items-center justify-between gap-2 flex-wrap">
								<h4 className="text-sm font-semibold">
									{openFamily === "printer_image"
										? "sendImageToPrinters — all results"
										: "openRegister — all results"}
								</h4>
								<button
									type="button"
									className="text-xs text-white/65 hover:text-white"
									onClick={() => setOpenFamily(null)}
								>
									Close
								</button>
							</div>
							{historyLoading && (
								<p className="text-xs text-white/65">Loading history…</p>
							)}
							{historyError && (
								<p className="text-xs text-destructive">{historyError}</p>
							)}
							{!historyLoading && !historyError && historyRows.length === 0 && (
								<p className="text-xs text-white/65">
									No signals for this command in the selected period.
								</p>
							)}
							{!historyLoading && !historyError && historyRows.length > 0 && (
								<ul className="grid gap-2 sm:grid-cols-2 max-h-[min(50vh,420px)] overflow-y-auto thin-h-scroll pr-1">
									{historyRows.map((row, i) => {
										const ts = h("timestamp");
										const title = h("title");
										const summary = h("summary");
										const sk = h("signal_key");
										const rs = h("result_or_status");
										const props = h("properties");
										const result = String(row[rs] ?? "");
										const rowKey = `hist-${i}`;
										const bad =
											result === "failure" ||
											result === "timeout" ||
											result === "disconnected";
										const titleStr = String(row[title] ?? "");
										const signalStr = String(row[sk] ?? "");
										const showSignal =
											signalStr && signalStr !== titleStr;
										return (
											<li
												key={rowKey}
												className="rounded-lg border border-white/15 p-3 text-sm"
											>
												<div className="flex flex-wrap items-start justify-between gap-2">
													<div className="flex flex-wrap items-center gap-2 min-w-0">
														<span
															className={`text-[10px] font-semibold uppercase shrink-0 rounded px-1.5 py-0.5 ${
																result === "success" ||
																result === "recovered" ||
																result === "started"
																	? "bg-success/15 text-success"
																	: bad
																		? "bg-destructive/10 text-destructive"
																		: "bg-white/15 text-white/80"
															}`}
														>
															{result || "—"}
														</span>
													</div>
													<span className="text-[10px] text-white/60 whitespace-nowrap">
														{formatEstDateTime(String(row[ts] ?? ""), true)}
													</span>
												</div>
												<p className="font-medium mt-1.5 line-clamp-2">
													{titleStr || signalStr || "—"}
												</p>
												{row[summary] ? (
													<p className="text-xs text-white/65 mt-0.5 line-clamp-3">
														{String(row[summary])}
													</p>
												) : null}
												{showSignal ? (
													<p className="text-[10px] text-white/50 font-mono mt-1 break-all">
														{signalStr}
													</p>
												) : null}
												<button
													type="button"
													className="text-xs text-sky-300 mt-2 hover:underline"
													onClick={() => toggle(rowKey)}
												>
													{expanded[rowKey] ? "Hide raw payload" : "Show raw payload"}
												</button>
												{expanded[rowKey] && (
													<pre className="mt-2 text-[10px] bg-white/[0.08] rounded-md p-2 overflow-x-auto font-mono whitespace-pre-wrap break-all max-h-40 overflow-y-auto text-white/90">
														{(() => {
															const raw = row[props];
															if (typeof raw !== "string") {
																return JSON.stringify(raw ?? {}, null, 2);
															}
															try {
																return JSON.stringify(JSON.parse(raw), null, 2);
															} catch {
																return raw;
															}
														})()}
													</pre>
												)}
											</li>
										);
									})}
								</ul>
							)}
						</section>
					)}

					<section className="space-y-2 border-t border-white/15 pt-4">
						<h4 className="text-sm font-semibold">
							Latest periodic checks (heartbeat)
						</h4>
						{periodicSorted.length === 0 ? (
							<p className="text-xs text-white/65">
								No periodic health checks in this period.
							</p>
						) : (
							<ul className="grid gap-2 sm:grid-cols-2">
								{periodicSorted.map((row, i) => {
									const ts = m("timestamp");
									const title = m("title");
									const summary = m("summary");
									const rs = m("result_or_status");
									const props = m("properties");
									const status = String(row[rs] ?? "");
									const healthy = status === "healthy";
									const rowKey = `per-${i}`;
									return (
										<li
											key={rowKey}
											className="rounded-lg border border-white/15 p-3 text-sm"
										>
											<div className="flex flex-wrap items-start justify-between gap-2">
												<div className="flex flex-wrap items-center gap-2 min-w-0">
													<span
														className={`text-[10px] font-semibold uppercase shrink-0 rounded px-1.5 py-0.5 ${
															healthy
																? "bg-success/15 text-success"
																: "bg-destructive/10 text-destructive"
														}`}
													>
														{status || "—"}
													</span>
												</div>
												<span className="text-[10px] text-white/60 whitespace-nowrap">
													{formatEstDateTime(String(row[ts] ?? ""), true)}
												</span>
											</div>
											<p className="font-medium mt-1.5 line-clamp-2">
												{String(row[title] ?? "")}
											</p>
											{row[summary] ? (
												<p className="text-xs text-white/65 mt-0.5 line-clamp-3">
													{String(row[summary])}
												</p>
											) : null}
											<button
												type="button"
												className="text-xs text-sky-300 mt-2 hover:underline"
												onClick={() => toggle(rowKey)}
											>
												{expanded[rowKey] ? "Hide raw payload" : "Show raw payload"}
											</button>
											{expanded[rowKey] && (
												<pre className="mt-2 text-[10px] bg-white/[0.08] rounded-md p-2 overflow-x-auto font-mono whitespace-pre-wrap break-all max-h-40 overflow-y-auto text-white/90">
													{(() => {
														const raw = row[props];
														if (typeof raw !== "string") {
															return JSON.stringify(raw ?? {}, null, 2);
														}
														try {
															return JSON.stringify(JSON.parse(raw), null, 2);
														} catch {
															return raw;
														}
													})()}
												</pre>
											)}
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
}
