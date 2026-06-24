"use client";

import {
    CartesianGrid,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

export type BulkDiscountChartPoint = {
    headcount: number;
    priceCents: number;
};

const chartTickFill = "rgba(255,255,255,0.62)";
const chartGridStroke = "rgba(255,255,255,0.12)";

export type BulkDiscountCurveChartProps = {
    series: BulkDiscountChartPoint[];
    formatPriceCents: (cents: number) => string;
    xLabel?: string;
    yLabel?: string;
};

export function BulkDiscountCurveChart({
    series,
    formatPriceCents,
    xLabel = "Guests",
    yLabel = "Price / person",
}: BulkDiscountCurveChartProps) {
    const chartData = series.map((p) => ({
        headcount: p.headcount,
        dollars: p.priceCents / 100,
        priceCents: p.priceCents,
    }));
    const maxY =
        chartData.length > 0
            ? Math.max(...chartData.map((d) => d.dollars), 0.01)
            : 1;

    return (
        <div
            className="w-full min-w-0 h-[240px] sm:h-[280px]"
            role="img"
            aria-label="Per-person price by headcount"
        >
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                    <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={chartGridStroke}
                    />
                    <XAxis
                        dataKey="headcount"
                        type="number"
                        domain={["dataMin", "dataMax"]}
                        tickMargin={8}
                        tick={{ fontSize: 12, fill: chartTickFill }}
                        stroke={chartGridStroke}
                        label={{
                            value: xLabel,
                            position: "insideBottom",
                            offset: -2,
                            fill: chartTickFill,
                            fontSize: 11,
                        }}
                    />
                    <YAxis
                        dataKey="dollars"
                        domain={[0, maxY * 1.08]}
                        width={56}
                        tickMargin={4}
                        tick={{ fontSize: 12, fill: chartTickFill }}
                        stroke={chartGridStroke}
                        tickFormatter={(v) => `$${Number(v).toFixed(0)}`}
                        label={{
                            value: yLabel,
                            angle: -90,
                            position: "insideLeft",
                            fill: chartTickFill,
                            fontSize: 11,
                        }}
                    />
                    <Tooltip
                        contentStyle={{
                            backgroundColor: "rgba(12,12,14,0.96)",
                            border: "1px solid rgba(255,255,255,0.14)",
                            borderRadius: 8,
                            color: "#fff",
                        }}
                        labelStyle={{ color: "rgba(255,255,255,0.85)" }}
                        formatter={(
                            _value: number,
                            _name: string,
                            item: { payload?: { priceCents?: number } },
                        ) => {
                            const cents = item?.payload?.priceCents ?? 0;
                            return [
                                formatPriceCents(cents),
                                "Per person",
                            ] as [string, string];
                        }}
                        labelFormatter={(n) => `${n} guests`}
                    />
                    <Line
                        type="monotone"
                        dataKey="dollars"
                        stroke="var(--primary)"
                        strokeWidth={2}
                        dot={false}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}
