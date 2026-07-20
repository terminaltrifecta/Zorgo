"use client";

import { cn } from "@/lib/utils";
import type {
	MetricComparison,
	MetricTableColumn,
	MetricTableRow,
} from "@zorgo/universal/schemas";
import { formatCell } from "../shared/formatters";
import { ComparisonBadge } from "../shared/ComparisonBadge";

interface TableDetailProps {
	columns: MetricTableColumn[];
	rows: MetricTableRow[];
	comparison?: MetricComparison | null;
	dashboardDark?: boolean;
}

export function TableDetail({
	columns,
	rows,
	comparison,
	dashboardDark,
}: TableDetailProps) {
	return (
		<div className="space-y-3">
			{comparison && (
				<ComparisonBadge comparison={comparison} dashboardDark={dashboardDark} />
			)}
			<div className="min-w-0 max-w-full max-h-[calc(100vh-14rem)] overflow-auto -mx-1 px-1">
				<table
					className={cn(
						"w-full text-sm",
						dashboardDark && "text-white/90",
					)}
				>
					<thead>
						<tr
							className={cn(
								"border-b",
								dashboardDark
									? "border-white/15"
									: "border-border",
							)}
						>
							{columns.map((col) => (
								<th
									key={col.key}
									className={cn(
										"text-left font-medium py-2 px-3",
										dashboardDark
											? "text-white/60"
											: "text-muted-foreground",
									)}
								>
									{col.label}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{rows.map((row, i) => (
							<tr
								key={i}
								className={cn(
									"border-b",
									dashboardDark
										? "border-white/10 hover:bg-white/[0.06]"
										: "border-border/50 hover:bg-muted/50",
								)}
							>
								{columns.map((col, j) => (
									<td key={col.key} className="py-2 px-3">
										{formatCell(row[j], col.dataType)}
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}
