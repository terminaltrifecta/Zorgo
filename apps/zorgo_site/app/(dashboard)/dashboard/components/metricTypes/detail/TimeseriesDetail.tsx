"use client";

import { cn } from "@/lib/utils";
import type {
	MetricComparison,
	MetricTimeseriesPoint,
} from "@zorgo/universal/schemas";
import {
	LineChart,
	Line,
	CartesianGrid,
	XAxis,
	YAxis,
	Tooltip,
	ResponsiveContainer,
} from "recharts";
import { ComparisonBadge } from "../shared/ComparisonBadge";
import { formatMetricValue, type MetricFormat } from "../shared/formatters";

interface TimeseriesDetailProps {
	points: MetricTimeseriesPoint[];
	label: string;
	format?: MetricFormat;
	comparison?: MetricComparison | null;
	dashboardDark?: boolean;
}

const chartTickFill = "rgba(255,255,255,0.62)";
const chartGridStroke = "rgba(255,255,255,0.12)";

function formatBucket(v: string): string {
	try {
		const d = new Date(v);
		if (Number.isNaN(d.getTime())) return v;
		return d.toLocaleDateString(undefined, { month: "numeric", day: "numeric" });
	} catch {
		return String(v);
	}
}

function formatBucketFull(v: string): string {
	try {
		const d = new Date(v);
		return Number.isNaN(d.getTime()) ? v : d.toLocaleString();
	} catch {
		return String(v);
	}
}

export function TimeseriesDetail({
	points,
	label,
	format = "number",
	comparison,
	dashboardDark,
}: TimeseriesDetailProps) {
	const isCurrency = format === "currency";
	const displayValue = (raw: number) => (isCurrency ? raw / 100 : raw);
	const chartData = points.map((p) => ({ bucket: p.bucket, value: displayValue(p.value) }));
	const maxVal = chartData.length ? Math.max(...chartData.map((d) => d.value)) : 100;

	const formatTick = (v: number) => (isCurrency ? `$${v.toFixed(0)}` : String(v));
	const formatTooltip = (v: number) => (isCurrency ? `$${v.toFixed(2)}` : String(v));

	const summary = points.length
		? `${label} over time, ${formatMetricValue(Math.min(...points.map((p) => p.value)), format)} – ${formatMetricValue(Math.max(...points.map((p) => p.value)), format)}, ${points.length} points`
		: `${label}: no data`;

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
				aria-label={summary}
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
							tickFormatter={formatBucket}
							stroke={dashboardDark ? chartGridStroke : undefined}
							className={cn(!dashboardDark && "text-muted-foreground")}
						/>
						<YAxis
							dataKey="value"
							domain={[0, maxVal * 1.1]}
							width={56}
							tickMargin={4}
							tick={{
								fontSize: 12,
								fill: dashboardDark ? chartTickFill : undefined,
							}}
							tickFormatter={formatTick}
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
							labelFormatter={formatBucketFull}
							formatter={formatTooltip}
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
		</div>
	);
}
