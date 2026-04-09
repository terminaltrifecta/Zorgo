"use client";

import { cn } from "@/lib/utils";
import type {
	MetricComparison,
	MetricMultiTimeseriesSeries,
} from "@zorgo/universal/schemas";
import {
	LineChart,
	Line,
	CartesianGrid,
	XAxis,
	YAxis,
	Tooltip,
	Legend,
	ResponsiveContainer,
} from "recharts";
import { ComparisonBadge } from "../shared/ComparisonBadge";
import type { MetricFormat } from "../shared/formatters";

const SERIES_COLORS = [
	"var(--primary)",
	"var(--chart-2, #2563eb)",
	"var(--chart-3, #16a34a)",
	"var(--chart-4, #ea580c)",
	"var(--chart-5, #8b5cf6)",
];

interface MultiTimeseriesDetailProps {
	series: MetricMultiTimeseriesSeries[];
	label: string;
	format?: MetricFormat;
	comparison?: MetricComparison | null;
	dashboardDark?: boolean;
}

const chartTickFill = "rgba(255,255,255,0.62)";
const chartGridStroke = "rgba(255,255,255,0.12)";

export function MultiTimeseriesDetail({
	series,
	label,
	format = "number",
	comparison,
	dashboardDark,
}: MultiTimeseriesDetailProps) {
	if (!series.length) {
		return (
			<div
				className={cn(
					"flex h-48 items-center justify-center text-sm",
					dashboardDark ? "text-white/65" : "text-muted-foreground",
				)}
			>
				No data available.
			</div>
		);
	}

	const bucketMap = new Map<string, Record<string, number>>();
	for (const s of series) {
		for (const p of s.points) {
			const row = bucketMap.get(p.bucket) ?? {};
			row[s.seriesId] =
				format === "currency" ? p.value / 100 : p.value;
			bucketMap.set(p.bucket, row);
		}
	}
	const chartData = Array.from(bucketMap.entries())
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([bucket, values]) => ({ bucket, ...values }));

	const allValues = chartData.flatMap((d) =>
		series.map((s) => (d[s.seriesId] as number) ?? 0),
	);
	const maxVal = allValues.length ? Math.max(...allValues) : 100;

	return (
		<div className="space-y-3">
			{comparison && (
				<ComparisonBadge
					comparison={comparison}
					format={format}
					dashboardDark={dashboardDark}
				/>
			)}
			<div
				className="w-full min-w-0 h-[260px] sm:h-[320px] md:h-[360px]"
				role="img"
				aria-label={`${label}: ${series.length} series`}
			>
				<ResponsiveContainer width="100%" height="100%">
					<LineChart data={chartData}>
						<CartesianGrid
							strokeDasharray="3 3"
							stroke={dashboardDark ? chartGridStroke : undefined}
							className={cn(!dashboardDark && "stroke-muted")}
						/>
						<XAxis
							dataKey="bucket"
							tickMargin={8}
							tick={{
								fontSize: 12,
								fill: dashboardDark ? chartTickFill : undefined,
							}}
							tickFormatter={(v) => {
								try {
									const d = new Date(v);
									if (Number.isNaN(d.getTime())) return v;
									return d.toLocaleDateString(undefined, {
										month: "numeric",
										day: "numeric",
									});
								} catch {
									return String(v);
								}
							}}
							stroke={dashboardDark ? chartGridStroke : undefined}
							className={cn(!dashboardDark && "text-muted-foreground")}
						/>
						<YAxis
							domain={[0, maxVal * 1.1]}
							width={56}
							tickMargin={4}
							tick={{
								fontSize: 12,
								fill: dashboardDark ? chartTickFill : undefined,
							}}
							tickFormatter={(v) =>
								format === "currency"
									? `$${Number(v).toFixed(0)}`
									: String(v)
							}
							stroke={dashboardDark ? chartGridStroke : undefined}
							className={cn(!dashboardDark && "text-muted-foreground")}
						/>
						<Tooltip
							contentStyle={
								dashboardDark
									? {
											backgroundColor: "rgba(12,12,14,0.96)",
											border: "1px solid rgba(255,255,255,0.14)",
											borderRadius: 8,
											color: "#fff",
										}
									: {
											backgroundColor: "var(--card)",
											border: "1px solid var(--border)",
										}
							}
							labelStyle={
								dashboardDark
									? { color: "rgba(255,255,255,0.85)" }
									: undefined
							}
							itemStyle={dashboardDark ? { color: "#fff" } : undefined}
							labelFormatter={(v) => {
								try {
									const d = new Date(v);
									return Number.isNaN(d.getTime())
										? v
										: d.toLocaleString();
								} catch {
									return String(v);
								}
							}}
						/>
						<Legend
							wrapperStyle={
								dashboardDark
									? { color: "rgba(255,255,255,0.78)" }
									: undefined
							}
						/>
						{series.map((s, i) => (
							<Line
								key={s.seriesId}
								type="monotone"
								dataKey={s.seriesId}
								name={s.label}
								stroke={
									SERIES_COLORS[i % SERIES_COLORS.length]
								}
								strokeWidth={2}
								dot={{ r: 2 }}
							/>
						))}
					</LineChart>
				</ResponsiveContainer>
			</div>
		</div>
	);
}
