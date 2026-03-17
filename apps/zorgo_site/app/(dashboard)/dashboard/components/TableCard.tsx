"use client";

import { useMetric, type MetricRequestParams } from "@zorgo";
import { cn } from "@/lib/utils";

function formatCell(
	value: string | number | boolean | null | undefined,
	dataType?: string,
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
			aria-label={label}
			className={cn(
				"rounded-lg border border-border bg-card text-card-foreground text-left w-full transition-[box-shadow,border-color]",
				"shadow-sm",
				"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
				selected && "ring-2 ring-primary/50 border-primary/60 bg-primary/5",
				onClick &&
					"cursor-pointer hover:border-muted-foreground/25 hover:shadow",
				className,
			)}>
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
						<div className="mt-3 text-sm">
							{table &&
								table.columns.length > 0 &&
								(() => {
									const col0 = table.columns[0];
									const col1 = table.columns[1];
									const rankDeltaIdx = table.columns.findIndex(
										(c) => c.dataType === "rank_delta",
									);
									const hasRankDelta = rankDeltaIdx !== -1;
									const rankCol = hasRankDelta
										? "2.5rem"
										: "1.5rem";
									return (
										<div className="min-w-0">
											<div
												className="grid gap-x-2 items-center text-xs font-medium text-muted-foreground border-b border-border pb-1.5 mb-1.5"
												style={{
													gridTemplateColumns: `${rankCol} 1fr auto`,
												}}>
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
													style={{
														gridTemplateColumns: `${rankCol} 1fr auto`,
													}}>
													<span className="text-left tabular-nums text-foreground/90 flex items-center gap-0.5">
														{i + 1}.
														{hasRankDelta &&
															(() => {
																const val = row[rankDeltaIdx];
																if (val == null)
																	return (
																		<span className="text-muted-foreground text-[10px]">
																			new
																		</span>
																	);
																const delta = Number(val);
																if (delta > 0)
																	return (
																		<span className="text-emerald-500 text-[10px]">
																			↑{delta}
																		</span>
																	);
																if (delta < 0)
																	return (
																		<span className="text-rose-500 text-[10px]">
																			↓{Math.abs(delta)}
																		</span>
																	);
																return (
																	<span className="text-muted-foreground text-[10px]">
																		→
																	</span>
																);
															})()}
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
									);
								})()}
						</div>
					</>
				)}
			</div>
		</button>
	);
}
