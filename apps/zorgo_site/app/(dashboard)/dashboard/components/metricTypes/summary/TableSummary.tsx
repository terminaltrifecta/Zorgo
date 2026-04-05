"use client";

import type {
	MetricComparison,
	MetricTableColumn,
	MetricTableRow,
} from "@zorgo/universal/schemas";
import { ArrowUp, ArrowDown, ArrowRight } from "iconoir-react";
import { formatCell } from "../shared/formatters";
import { ComparisonBadge } from "../shared/ComparisonBadge";

interface TableSummaryProps {
	columns: MetricTableColumn[];
	rows: MetricTableRow[];
	label: string;
	previewRows?: number;
	comparison?: MetricComparison | null;
}

function RankDelta({ value }: { value: number | string | boolean | null | undefined }) {
	if (value == null) {
		return <span className="text-muted-foreground text-[10px]">new</span>;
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
		<span className="text-muted-foreground text-[10px]">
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
			<div className="font-semibold tracking-tight text-lg text-foreground">
				{label}
			</div>
			<div className="mt-3 text-sm min-w-0">
				<div
					className="grid gap-x-2 items-center text-xs font-medium text-muted-foreground border-b border-border pb-1.5 mb-1.5"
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
						className="grid gap-x-2 items-center py-1 text-muted-foreground"
						style={{ gridTemplateColumns: `${rankCol} 1fr auto` }}
					>
						<span className="text-left tabular-nums text-foreground/90 flex items-center gap-0.5">
							{i + 1}.
							{hasRankDelta && <RankDelta value={row[rankDeltaIdx]} />}
						</span>
						<span className="min-w-0 truncate text-left text-foreground">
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
					<ComparisonBadge comparison={comparison} />
				</div>
			)}
		</>
	);
}
