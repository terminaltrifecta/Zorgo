"use client";

import { useState, useMemo } from "react";
import { useMetric } from "@zorgo";
import type { MetricRequestParams } from "@zorgo";
import { useModalStore } from "@zorgo";
import { ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE = 20;

interface SystemErrorsSectionProps {
	startDate: Date;
	endDate: Date;
	franchiseId: number;
}

function buildErrorsListParams(
	startDate: Date,
	endDate: Date,
	franchiseId: number,
	page: number
): MetricRequestParams {
	return {
		metricId: "system_errors_list",
		franchiseId,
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
}: SystemErrorsSectionProps) {
	const [page, setPage] = useState(1);
	const openModal = useModalStore((s) => s.openModal);

	const requestParams = useMemo(
		() => buildErrorsListParams(startDate, endDate, franchiseId, page),
		[startDate, endDate, franchiseId, page]
	);

	const { data, loading, error } = useMetric(requestParams);

	const totalRows = data?.result.kind === "table" ? data.result.totalRows ?? 0 : 0;
	const columns = data?.result.kind === "table" ? data.result.columns : [];
	const rows = data?.result.kind === "table" ? data.result.rows : [];
	const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));

	const handleRowClick = (row: (string | number | boolean | null)[]) => {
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
				timestamp: row[0] ?? "",
				project_id: row[1] ?? "",
				device_id: row[2] ?? "",
				message: row[3] ?? "",
				critical: row[4] ?? "",
			},
		});
	};

	if (loading) {
		return (
			<div className="flex min-h-[120px] items-center justify-center text-sm text-muted-foreground">
				Loading errors…
			</div>
		);
	}

	if (error) {
		return (
			<div className="flex min-h-[120px] items-center justify-center text-sm text-destructive">
				{error}
			</div>
		);
	}

	if (!data || data.result.kind !== "table" || rows.length === 0) {
		return (
			<div className="flex min-h-[120px] items-center justify-center text-sm text-muted-foreground">
				No system errors in this period.
			</div>
		);
	}

	const timestampIdx = columns.findIndex((c) => c.key === "timestamp");
	const projectIdx = columns.findIndex((c) => c.key === "project_id");
	const messageIdx = columns.findIndex((c) => c.key === "message");

	return (
		<div className="space-y-4">
			<div className="overflow-x-auto rounded-md border border-border">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border bg-muted/50">
							<th className="text-left py-2 px-3 font-medium text-foreground">Time</th>
							<th className="text-left py-2 px-3 font-medium text-foreground">Device type</th>
							<th className="text-left py-2 px-3 font-medium text-foreground">Message</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((row, i) => (
							<tr
								key={i}
								className="border-b border-border hover:bg-muted/30 cursor-pointer transition-colors"
								onClick={() => handleRowClick(row)}
							>
								<td className="py-2 px-3 text-muted-foreground">
									{timestampIdx >= 0 ? String(row[timestampIdx] ?? "—") : "—"}
								</td>
								<td className="py-2 px-3">
									{projectIdx >= 0 ? (
										<span className="inline-flex items-center rounded bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
											{String(row[projectIdx] ?? "—")}
										</span>
									) : (
										"—"
									)}
								</td>
								<td className="py-2 px-3 text-foreground max-w-[320px] truncate">
									{messageIdx >= 0 ? String(row[messageIdx] ?? "—") : "—"}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>

			{totalPages > 1 && (
				<div className="flex items-center justify-between gap-4">
					<span className="text-sm text-muted-foreground">
						Page {page} of {totalPages} · {totalRows} total
					</span>
					<div className="flex items-center gap-1">
						<button
							type="button"
							onClick={() => setPage((p) => Math.max(1, p - 1))}
							disabled={page <= 1}
							className="p-2 rounded-md border border-border bg-background hover:bg-muted disabled:opacity-50 disabled:pointer-events-none"
						>
							<ChevronLeft className="h-4 w-4" />
						</button>
						<button
							type="button"
							onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
							disabled={page >= totalPages}
							className="p-2 rounded-md border border-border bg-background hover:bg-muted disabled:opacity-50 disabled:pointer-events-none"
						>
							<ChevronRight className="h-4 w-4" />
						</button>
					</div>
				</div>
			)}
		</div>
	);
}
