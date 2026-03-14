"use client";

import { useMetric, type MetricRequestParams } from "@zorgo";
import { cn } from "@/lib/utils";
import { TrendIndicator } from "./TrendIndicator";

function formatCell(
	value: string | number | boolean | null | undefined,
	dataType?: string
): string {
	if (value === null || value === undefined) return "—";
	if (dataType === "currency") {
		const n = Number(value);
		return Number.isNaN(n) ? String(value) : `$${(n / 100).toFixed(2)}`;
	}
	if (dataType === "integer" || dataType === "number") {
		const n = Number(value);
		return Number.isNaN(n) ? String(value) : n.toLocaleString();
	}
	return String(value);
}

interface TableCardProps {
	label: string;
	requestParams: MetricRequestParams | null;
	previewRows?: number;
	selected?: boolean;
	onClick?: () => void;
	className?: string;
}

export function TableCard({
	label,
	requestParams,
	previewRows = 3,
	selected,
	onClick,
	className,
}: TableCardProps) {
	const { data, loading, error } = useMetric(requestParams);
	const table =
		data?.result?.kind === "table"
			? { columns: data.result.columns, rows: data.result.rows }
			: null;
	const preview = table?.rows?.slice(0, previewRows) ?? [];

	return (
		<button
			type="button"
			onClick={onClick}
			className={cn(
				"rounded-lg border border-border bg-card text-card-foreground text-left w-full transition-[box-shadow,border-color]",
				"shadow-sm",
				selected &&
					"ring-2 ring-primary/50 border-primary/60 bg-primary/5",
				onClick &&
					"cursor-pointer hover:border-muted-foreground/25 hover:shadow",
				className
			)}
		>
			<div className="flex flex-col px-4 py-3 sm:px-5 sm:py-4">
				{error && (
					<p className="text-sm text-destructive">
						Couldn&apos;t load. Try again or change the date range.
					</p>
				)}
				{loading && !data && (
					<div className="text-sm text-muted-foreground">Loading…</div>
				)}
				{!error && !loading && (
					<>
						<div className="font-semibold tracking-tight text-lg text-foreground">
							{label}
						</div>
						{data?.comparison && (
							<div className="mt-1">
								<TrendIndicator comparison={data.comparison} />
							</div>
						)}
						<div className="mt-3 space-y-2 text-sm text-muted-foreground">
							{preview.map((row, i) => (
								<div
									key={i}
									className="flex justify-between gap-2"
								>
									{table!.columns.map((col, j) => (
										<span key={col.key}>
											{formatCell(row[j], col.dataType)}
										</span>
									))}
								</div>
							))}
						</div>
					</>
				)}
			</div>
		</button>
	);
}
