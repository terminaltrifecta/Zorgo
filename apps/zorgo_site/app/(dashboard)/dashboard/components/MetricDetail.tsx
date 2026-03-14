"use client";

import type { MetricResponse } from "@zorgo/universal/schemas";
import {
	LineChart,
	Line,
	CartesianGrid,
	XAxis,
	YAxis,
	Tooltip,
	ResponsiveContainer,
} from "recharts";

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

interface MetricDetailProps {
	data: MetricResponse | null | undefined;
	label: string;
	format?: "currency" | "integer" | "number";
}

export function MetricDetail({ data, label, format = "number" }: MetricDetailProps) {
	if (!data) {
		return (
			<div className="flex min-h-[280px] items-center justify-center text-sm text-muted-foreground">
				Select a metric or adjust filters to see details.
			</div>
		);
	}

	if (data.result.kind === "timeseries") {
		const points = data.result.points ?? [];
		const chartData = points.map((p) => ({
			bucket: p.bucket,
			value: format === "currency" ? p.value / 100 : p.value,
			raw: p.value,
		}));
		const maxVal = chartData.length
			? Math.max(...chartData.map((d) => d.value))
			: 100;

		return (
			<div className="w-full min-h-[320px] h-[360px] min-w-0">
				<ResponsiveContainer width="100%" height="100%">
					<LineChart data={chartData}>
						<CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
						<XAxis
							dataKey="bucket"
							tickMargin={8}
							tickFormatter={(v) => {
								try {
									const d = new Date(v);
									return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString();
								} catch {
									return String(v);
								}
							}}
							className="text-muted-foreground"
						/>
						<YAxis
							dataKey="value"
							domain={[0, maxVal * 1.1]}
							width={60}
							tickMargin={8}
							tickFormatter={(v) =>
								format === "currency" ? `$${Number(v).toFixed(2)}` : String(v)
							}
							className="text-muted-foreground"
						/>
						<Tooltip
							contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)" }}
							labelFormatter={(v) => {
								try {
									const d = new Date(v);
									return Number.isNaN(d.getTime()) ? v : d.toLocaleString();
								} catch {
									return String(v);
								}
							}}
							formatter={(value: number) =>
								format === "currency" ? `$${Number(value).toFixed(2)}` : value
							}
						/>
						<Line
							type="monotone"
							dataKey="value"
							stroke="var(--primary)"
							strokeWidth={2}
							dot={{ r: 3 }}
						/>
					</LineChart>
				</ResponsiveContainer>
			</div>
		);
	}

	if (data.result.kind === "table") {
		const { columns, rows } = data.result;

		return (
			<div className="min-w-0 max-w-full overflow-x-auto">
				<table className="w-full text-sm min-w-[280px]">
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
		);
	}

	return (
		<div className="flex h-48 items-center justify-center text-muted-foreground">
			Unsupported metric type
		</div>
	);
}
