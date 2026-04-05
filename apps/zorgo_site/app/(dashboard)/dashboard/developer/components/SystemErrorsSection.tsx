"use client";

import { useState, useMemo, useCallback } from "react";
import { useMetric } from "@zorgo";
import type { MetricRequestParams } from "@zorgo";
import { useModalStore } from "@zorgo";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatEstDateTime } from "../devMetricsUi";

const PAGE_SIZE = 20;

interface SystemErrorsSectionProps {
	startDate: Date;
	endDate: Date;
	franchiseId: number;
	locationId?: number[];
	developerMetrics?: boolean;
}

function buildErrorsListParams(
	startDate: Date,
	endDate: Date,
	franchiseId: number,
	page: number,
	locationId?: number[]
): MetricRequestParams {
	return {
		metricId: "system_errors_list",
		franchiseId,
		locationId: locationId?.length ? locationId : undefined,
		startDate: startDate.toISOString(),
		endDate: endDate.toISOString(),
		groupSize: "day",
		comparison: "none",
		timezone: "UTC",
		page,
		pageSize: PAGE_SIZE,
	};
}

export function SystemErrorsSection({
	startDate,
	endDate,
	franchiseId,
	locationId,
	developerMetrics,
}: SystemErrorsSectionProps) {
	const [page, setPage] = useState(1);
	const openModal = useModalStore((s) => s.openModal);

	const requestParams = useMemo(
		() => buildErrorsListParams(startDate, endDate, franchiseId, page, locationId),
		[startDate, endDate, franchiseId, page, locationId]
	);

	const { data, loading, error } = useMetric(requestParams);

	const totalRows = data?.result.kind === "table" ? data.result.totalRows ?? 0 : 0;
	const columns = useMemo(
		() => (data?.result.kind === "table" ? data.result.columns : []),
		[data],
	);
	const rows = data?.result.kind === "table" ? data.result.rows : [];
	const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

	const timestampIdx = columns.findIndex((c) => c.key === "timestamp");
	const projectIdx = columns.findIndex((c) => c.key === "project_id");
	const deviceIdx = columns.findIndex((c) => c.key === "device_id");
	const messageIdx = columns.findIndex((c) => c.key === "message");
	const criticalIdx = columns.findIndex((c) => c.key === "critical");

	const handleRowOpen = useCallback(
		(row: (string | number | boolean | null)[]) => {
			const colIndex = columns.findIndex((c) => c.key === "properties");
			if (colIndex === -1) return;
			const raw = row[colIndex];
			let properties: unknown = {};
			try {
				properties = typeof raw === "string" ? JSON.parse(raw) : raw ?? {};
			} catch {
				// ignore
			}
			openModal({
				type: "SYSTEM_ERROR_MODAL",
				props: {
					properties,
					timestamp: row[timestampIdx] ?? "",
					project_id: row[projectIdx] ?? "",
					device_id: row[deviceIdx] ?? "",
					message: row[messageIdx] ?? "",
					critical: row[criticalIdx] ?? "",
				},
			});
		},
		[columns, openModal, timestampIdx, projectIdx, deviceIdx, messageIdx, criticalIdx]
	);

	if (loading) {
		return (
			<div
				className={cn(
					"flex min-h-[120px] items-center justify-center text-sm",
					developerMetrics ? "text-white/70" : "text-muted-foreground",
				)}
			>
				Loading errors…
			</div>
		);
	}

	if (error) {
		return (
			<div className="flex min-h-[120px] items-center justify-center flex-col gap-1 text-sm">
				<span className="text-destructive">{error}</span>
				<span
					className={cn(
						"text-xs",
						developerMetrics ? "text-white/60" : "text-muted-foreground",
					)}
				>
					Try adjusting the date range.
				</span>
			</div>
		);
	}

	if (!data || data.result.kind !== "table" || rows.length === 0) {
		return (
			<div className="flex min-h-[140px] items-center justify-center flex-col gap-1.5 text-center px-4">
				<p
					className={cn(
						"text-sm",
						developerMetrics ? "text-white/75" : "text-muted-foreground",
					)}
				>
					No system errors in this period.
				</p>
				<p
					className={cn(
						"text-xs",
						developerMetrics ? "text-white/55" : "text-muted-foreground/70",
					)}
				>
					System errors are logged from POS and kiosk devices. If you expect errors, try a different date range or check that the franchise ID is correct.
				</p>
			</div>
		);
	}

	const criticalCount = rows.filter(
		(r) => criticalIdx >= 0 && r[criticalIdx] === "Yes"
	).length;

	return (
		<div className="space-y-4">
			{criticalCount > 0 && (
				<div className="flex items-center gap-2 rounded-md bg-destructive/10 border border-destructive/20 px-3 py-2 text-sm text-destructive">
					<span className="font-medium">{criticalCount} critical error{criticalCount !== 1 ? "s" : ""}</span>
					<span className="text-destructive/70">on this page — click rows for details.</span>
				</div>
			)}

			<div
				className={cn(
					"overflow-x-auto rounded-md border",
					developerMetrics ? "border-white/15" : "border-border",
				)}
			>
				<table className="w-full text-sm">
					<thead>
						<tr
							className={cn(
								"border-b",
								developerMetrics
									? "border-white/15 bg-white/[0.06]"
									: "border-border bg-muted/50",
							)}
						>
							<th
								scope="col"
								className={cn(
									"text-left py-2 px-3 font-medium",
									developerMetrics ? "text-white" : "text-foreground",
								)}
							>
								Time (ET)
							</th>
							<th
								scope="col"
								className={cn(
									"text-left py-2 px-3 font-medium",
									developerMetrics ? "text-white" : "text-foreground",
								)}
							>
								Project
							</th>
							<th
								scope="col"
								className={cn(
									"text-left py-2 px-3 font-medium",
									developerMetrics ? "text-white" : "text-foreground",
								)}
							>
								Device ID
							</th>
							<th
								scope="col"
								className={cn(
									"text-left py-2 px-3 font-medium",
									developerMetrics ? "text-white" : "text-foreground",
								)}
							>
								Message
							</th>
							<th
								scope="col"
								className={cn(
									"text-left py-2 px-3 font-medium",
									developerMetrics ? "text-white" : "text-foreground",
								)}
							>
								Severity
							</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((row, i) => {
							const isCritical = criticalIdx >= 0 && row[criticalIdx] === "Yes";
							const rawTs = timestampIdx >= 0 ? String(row[timestampIdx] ?? "") : "";
							const displayTs = rawTs ? formatEstDateTime(rawTs) : "—";

							return (
								<tr
									key={i}
									role="button"
									tabIndex={0}
									className={cn(
										"border-b cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-inset focus-visible:ring-1 focus-visible:ring-primary/50",
										developerMetrics
											? "border-white/10 hover:bg-white/[0.06] focus-visible:bg-white/[0.08]"
											: "border-border hover:bg-muted/30 focus-visible:bg-muted/40",
									)}
									onClick={() => handleRowOpen(row)}
									onKeyDown={(e) => {
										if (e.key === "Enter" || e.key === " ") {
											e.preventDefault();
											handleRowOpen(row);
										}
									}}
									aria-label={`System error: ${messageIdx >= 0 ? String(row[messageIdx] ?? "no message") : "no message"}${isCritical ? " (critical)" : ""}`}
								>
									<td
										className={cn(
											"py-2 px-3 whitespace-nowrap",
											developerMetrics ? "text-white/65" : "text-muted-foreground",
										)}
									>
										{displayTs}
									</td>
									<td className="py-2 px-3">
										{projectIdx >= 0 && row[projectIdx] ? (
											<span
												className={cn(
													"inline-flex items-center rounded px-2 py-0.5 text-xs font-medium",
													developerMetrics
														? "bg-white/10 text-white/90"
														: "bg-muted text-foreground",
												)}
											>
												{String(row[projectIdx])}
											</span>
										) : (
											"—"
										)}
									</td>
									<td
										className={cn(
											"py-2 px-3 text-xs",
											developerMetrics ? "text-white/60" : "text-muted-foreground",
										)}
									>
										{deviceIdx >= 0 ? String(row[deviceIdx] ?? "—") : "—"}
									</td>
									<td
										className={cn(
											"py-2 px-3 max-w-[280px] truncate",
											developerMetrics ? "text-white" : "text-foreground",
										)}
									>
										{messageIdx >= 0 ? String(row[messageIdx] ?? "—") : "—"}
									</td>
									<td className="py-2 px-3">
										{isCritical ? (
											<span className="inline-flex items-center rounded bg-destructive/10 text-destructive px-2 py-0.5 text-xs font-medium">
												Critical
											</span>
										) : (
											<span
												className={cn(
													"inline-flex items-center rounded px-2 py-0.5 text-xs font-medium",
													developerMetrics
														? "bg-white/10 text-white/70"
														: "bg-muted text-muted-foreground",
												)}
											>
												Non-critical
											</span>
										)}
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>

			<div className="flex items-center justify-between gap-4">
				<span
					className={cn(
						"text-sm",
						developerMetrics ? "text-white/65" : "text-muted-foreground",
					)}
				>
					Page {page} of {totalPages} · {totalRows} total error{totalRows !== 1 ? "s" : ""}
				</span>
				{totalPages > 1 && (
					<div className="flex items-center gap-1">
						<button
							type="button"
							onClick={() => setPage((p) => Math.max(1, p - 1))}
							disabled={page <= 1}
							aria-label="Previous page"
							className={cn(
								"p-2 rounded-md border disabled:opacity-50 disabled:pointer-events-none",
								developerMetrics
									? "border-white/20 bg-white/[0.06] text-white hover:bg-white/10"
									: "border-border bg-background hover:bg-muted",
							)}
						>
							<ChevronLeft className="h-4 w-4" aria-hidden="true" />
						</button>
						<button
							type="button"
							onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
							disabled={page >= totalPages}
							aria-label="Next page"
							className={cn(
								"p-2 rounded-md border disabled:opacity-50 disabled:pointer-events-none",
								developerMetrics
									? "border-white/20 bg-white/[0.06] text-white hover:bg-white/10"
									: "border-border bg-background hover:bg-muted",
							)}
						>
							<ChevronRight className="h-4 w-4" aria-hidden="true" />
						</button>
					</div>
				)}
			</div>
		</div>
	);
}
