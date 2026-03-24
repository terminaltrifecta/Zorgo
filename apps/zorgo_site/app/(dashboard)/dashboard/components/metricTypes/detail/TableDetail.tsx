"use client";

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
}

export function TableDetail({
	columns,
	rows,
	comparison,
}: TableDetailProps) {
	return (
		<div className="space-y-3">
			{comparison && <ComparisonBadge comparison={comparison} />}
			<div className="min-w-0 max-w-full max-h-[calc(100vh-14rem)] overflow-auto -mx-1 px-1">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border">
							{columns.map((col) => (
								<th
									key={col.key}
									className="text-left font-medium text-muted-foreground py-2 px-3"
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
								className="border-b border-border/50 hover:bg-muted/50"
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
