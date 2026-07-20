"use client";

import type {
	MetricComparison,
	MetricTableColumn,
	MetricTableRow,
} from "@zorgo/universal/schemas";
import { ArrowUp, ArrowDown, ArrowRight } from "iconoir-react";
import { cn } from "@/lib/utils";
import { formatCell } from "../shared/formatters";
import { ComparisonBadge } from "../shared/ComparisonBadge";

interface TableSummaryProps {
	columns: MetricTableColumn[];
	rows: MetricTableRow[];
	label: string;
	previewRows?: number;
	comparison?: MetricComparison | null;
	dashboardDark?: boolean;
}

function RankDelta({
	value,
	dashboardDark,
}: {
	value: number | string | boolean | null | undefined;
	dashboardDark?: boolean;
}) {
	if (value == null) {
		return (
			<span
				className={cn(
					"text-[10px]",
					dashboardDark ? "text-white/50" : "text-muted-foreground",
				)}
			>
				new
			</span>
		);
	}
	const delta = Number(value);
	if (delta > 0) {
		return (
			<span className="text-emerald-500 text-[10px] flex items-center gap-px">
				<ArrowUp className="h-2.5 w-2.5" aria-hidden />
				{delta}
			</span>
		);
	}
	if (delta < 0) {
		return (
			<span className="text-rose-500 text-[10px] flex items-center gap-px">
				<ArrowDown className="h-2.5 w-2.5" aria-hidden />
				{Math.abs(delta)}
			</span>
		);
	}
	return (
		<span
			className={cn(
				"text-[10px]",
				dashboardDark ? "text-white/50" : "text-muted-foreground",
			)}
		>
			<ArrowRight className="h-2.5 w-2.5" aria-hidden />
		</span>
	);
}

export function TableSummary({
	columns,
	rows,
	label,
	previewRows = 3,
	comparison,
	dashboardDark,
}: TableSummaryProps) {
	const preview = rows.slice(0, previewRows);
	if (!columns.length) return null;

	const col0 = columns[0];
	const col1 = columns[1];
	const rankDeltaIdx = columns.findIndex((c) => c.dataType === "rank_delta");
	const hasRankDelta = rankDeltaIdx !== -1;
	const rankCol = hasRankDelta ? "2.5rem" : "1.5rem";

	return (
		<>
			<div
				className={cn(
					"font-semibold tracking-tight text-lg",
					dashboardDark ? "text-white" : "text-foreground",
				)}
			>
				{label}
			</div>
			<div className="mt-3 text-sm min-w-0">
				<div
					className={cn(
						"grid gap-x-2 items-center text-xs font-medium border-b pb-1.5 mb-1.5",
						dashboardDark
							? "text-white/65 border-white/15"
							: "text-muted-foreground border-border",
					)}
					style={{ gridTemplateColumns: `${rankCol} 1fr auto` }}
				>
					<span className="text-left">#</span>
					<span className="min-w-0 truncate text-left">
						{col0?.label}
					</span>
					{col1 && (
						<span className="text-right tabular-nums">
							{col1.label}
						</span>
					)}
				</div>
				{preview.map((row, i) => (
					<div
						key={i}
						className={cn(
							"grid gap-x-2 items-center py-1",
							dashboardDark ? "text-white/75" : "text-muted-foreground",
						)}
						style={{ gridTemplateColumns: `${rankCol} 1fr auto` }}
					>
						<span
							className={cn(
								"text-left tabular-nums flex items-center gap-0.5",
								dashboardDark ? "text-white" : "text-foreground/90",
							)}
						>
							{i + 1}.
							{hasRankDelta && (
								<RankDelta value={row[rankDeltaIdx]} dashboardDark={dashboardDark} />
							)}
						</span>
						<span
							className={cn(
								"min-w-0 truncate text-left",
								dashboardDark ? "text-white" : "text-foreground",
							)}
						>
							{formatCell(row[0], col0?.dataType)}
						</span>
						{col1 && (
							<span className="text-right tabular-nums shrink-0">
								{formatCell(row[1], col1.dataType)}
							</span>
						)}
					</div>
				))}
			</div>
			{comparison && (
				<div className="mt-2">
					<ComparisonBadge comparison={comparison} dashboardDark={dashboardDark} />
				</div>
			)}
		</>
	);
}
