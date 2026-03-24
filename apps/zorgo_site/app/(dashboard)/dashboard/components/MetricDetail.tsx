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
	if (dataType === "rank_delta") {
		if (value === null || value === undefined) return "new";
		const n = Number(value);
		if (Number.isNaN(n)) return "—";
		if (n > 0) return `↑${n}`;
		if (n < 0) return `↓${Math.abs(n)}`;
		return "→";
	}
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

function summarizeTimeseries(
	metricLabel: string,
	points: { bucket: string; value: number }[],
	fmt: "currency" | "integer" | "number",
): string {
	if (!points.length) return `${metricLabel}: no data`;
	const vals = points.map((p) => (fmt === "currency" ? p.value / 100 : p.value));
	const min = Math.min(...vals);
	const max = Math.max(...vals);
	const fmtVal = (v: number) =>
		fmt === "currency" ? `$${v.toFixed(2)}` : fmt === "integer" ? Math.round(v).toLocaleString() : v.toFixed(1);
	return `${metricLabel} over time, ranging from ${fmtVal(min)} to ${fmtVal(max)} across ${points.length} data points`;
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

		const chartSummary = summarizeTimeseries(label, points, format);

		return (
			<div
				className="w-full min-w-0 h-[260px] sm:h-[320px] md:h-[360px]"
				role="img"
				aria-label={chartSummary}
			>
				<ResponsiveContainer width="100%" height="100%">
					<LineChart data={chartData}>
						<CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
						<XAxis
							dataKey="bucket"
							tickMargin={8}
							tick={{ fontSize: 12 }}
							tickFormatter={(v) => {
								try {
									const d = new Date(v);
									if (Number.isNaN(d.getTime())) return v;
									return d.toLocaleDateString(undefined, { month: "numeric", day: "numeric" });
								} catch {
									return String(v);
								}
							}}
							className="text-muted-foreground"
						/>
						<YAxis
							dataKey="value"
							domain={[0, maxVal * 1.1]}
							width={56}
							tickMargin={4}
							tick={{ fontSize: 12 }}
							tickFormatter={(v) =>
								format === "currency" ? `$${Number(v).toFixed(0)}` : String(v)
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
		);
	}

	return (
		<div className="flex h-48 items-center justify-center text-muted-foreground">
			Unsupported metric type
		</div>
	);
}
