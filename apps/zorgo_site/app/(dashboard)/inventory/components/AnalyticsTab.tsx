"use client";

import { useEffect, useMemo, useState } from "react";
import { InventoryStore } from "@zorgo";
import {
	Table,
	TableHeader,
	TableBody,
	TableRow,
	TableHead,
	TableCell,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";

interface AnalyticsTabProps {
	locationId: number;
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BLOCKS_PER_DAY = 48;

const usageChartConfig = {
	usage: { label: "Usage (g)", color: "var(--primary)" },
} satisfies ChartConfig;

function aggregateDailyTotals(vector: number[]): { day: string; usage: number }[] {
	return DAYS.map((day, dayIdx) => {
		let total = 0;
		for (let slot = 0; slot < BLOCKS_PER_DAY; slot++) {
			total += vector[dayIdx * BLOCKS_PER_DAY + slot] ?? 0;
		}
		return { day, usage: Math.round(total) };
	});
}

function aggregateHourlyForDay(vector: number[], dayIdx: number): { hour: string; usage: number }[] {
	const result: { hour: string; usage: number }[] = [];
	for (let h = 0; h < 24; h++) {
		const slot1 = dayIdx * BLOCKS_PER_DAY + h * 2;
		const slot2 = slot1 + 1;
		result.push({
			hour: h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`,
			usage: Math.round((vector[slot1] ?? 0) + (vector[slot2] ?? 0)),
		});
	}
	return result;
}

function UsageChart({ vector }: { vector: number[] }) {
	const [selectedDay, setSelectedDay] = useState<number | null>(null);

	const dailyData = useMemo(() => aggregateDailyTotals(vector), [vector]);
	const hourlyData = useMemo(
		() => selectedDay !== null ? aggregateHourlyForDay(vector, selectedDay) : null,
		[vector, selectedDay],
	);

	return (
		<div className="flex flex-col gap-2">
			<p className="text-xs text-muted-foreground">
				{selectedDay !== null
					? `Hourly breakdown — ${DAYS[selectedDay]}`
					: "Daily usage totals — click a bar for hourly detail"}
			</p>
			{selectedDay !== null && (
				<button onClick={() => setSelectedDay(null)} className="text-xs text-primary hover:underline self-start">
					Back to weekly view
				</button>
			)}
			<ChartContainer config={usageChartConfig} className="h-[260px] w-full">
				<BarChart
					data={hourlyData ?? dailyData}
					accessibilityLayer
					onClick={(e) => {
						if (selectedDay !== null) return;
						if (e?.activeTooltipIndex !== undefined) setSelectedDay(e.activeTooltipIndex);
					}}
				>
					<CartesianGrid vertical={false} />
					<XAxis dataKey={hourlyData ? "hour" : "day"} tickLine={false} axisLine={false} tickMargin={8} />
					<YAxis tickLine={false} axisLine={false} tickMargin={4} tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`} width={42} />
					<ChartTooltip content={<ChartTooltipContent />} />
					<Bar dataKey="usage" fill="var(--color-usage)" radius={[4, 4, 0, 0]} />
				</BarChart>
			</ChartContainer>
		</div>
	);
}

function ConfidenceBar({ score }: { score: number | null }) {
	if (score === null) return <span className="text-muted-foreground">—</span>;
	const pct = Math.round(score * 100);
	const color = score >= 0.7 ? "bg-emerald-500" : score >= 0.4 ? "bg-amber-500" : "bg-red-500";
	return (
		<div className="flex items-center gap-2">
			<div className="h-2 w-20 rounded-full bg-muted overflow-hidden">
				<div className={cn("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
			</div>
			<span className="text-sm tabular-nums">{pct}%</span>
		</div>
	);
}

export function AnalyticsTab({ locationId }: AnalyticsTabProps) {
	const analytics = InventoryStore((s) => s.analytics);
	const analyticsLoading = InventoryStore((s) => s.analyticsLoading);
	const forecast = InventoryStore((s) => s.forecast);
	const [selectedVector, setSelectedVector] = useState<string | null>(null);

	useEffect(() => {
		setSelectedVector(null);
		InventoryStore.getState().fetchAnalytics(locationId);
	}, [locationId]);

	const nameMap = useMemo(() => {
		const map = new Map<string, string>();
		for (const f of forecast) map.set(`${f.referenceType}:${f.referenceId}`, f.name);
		return map;
	}, [forecast]);

	const sortedConfidence = useMemo(() => {
		if (!analytics) return [];
		return [...analytics.confidence].sort((a, b) => {
			if (a.score === null && b.score === null) return 0;
			if (a.score === null) return 1;
			if (b.score === null) return -1;
			return a.score - b.score;
		});
	}, [analytics]);

	const vectorKeys = useMemo(() => {
		if (!analytics) return [];
		return Object.keys(analytics.vectors).filter((k) => analytics.vectors[k]?.some((v) => v > 0));
	}, [analytics]);

	useEffect(() => {
		if (vectorKeys.length > 0 && !selectedVector) setSelectedVector(vectorKeys[0]);
	}, [vectorKeys, selectedVector]);

	if (analyticsLoading && !analytics) {
		return <div className="py-12 text-center text-muted-foreground">Loading analytics...</div>;
	}

	return (
		<Tabs defaultValue="confidence" className="mt-4">
			<TabsList>
				<TabsTrigger value="confidence">Confidence</TabsTrigger>
				<TabsTrigger value="usage">Usage Patterns</TabsTrigger>
			</TabsList>

			<TabsContent value="confidence">
				<div className="flex flex-col gap-4 mt-2">
					<p className="text-sm text-muted-foreground">
						How confident the system is in its predictions for each tracked item, based on historical correction accuracy.
					</p>
					{sortedConfidence.length === 0 ? (
						<div className="py-12 text-center text-muted-foreground">No confidence data yet.</div>
					) : (
						<div className="rounded-lg border">
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>Item</TableHead>
										<TableHead>Type</TableHead>
										<TableHead>Confidence</TableHead>
										<TableHead className="text-center">Verified</TableHead>
										<TableHead className="text-right">Corrections</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{sortedConfidence.map((entry) => (
										<TableRow key={entry.key}>
											<TableCell className="font-medium">{nameMap.get(entry.key) ?? entry.key}</TableCell>
											<TableCell className="text-muted-foreground capitalize text-sm">{entry.referenceType}</TableCell>
											<TableCell><ConfidenceBar score={entry.score} /></TableCell>
											<TableCell className="text-center">
												{entry.verified
													? <CheckCircle2 className="h-4 w-4 text-emerald-500 mx-auto" />
													: <AlertCircle className="h-4 w-4 text-muted-foreground mx-auto" />
												}
											</TableCell>
											<TableCell className="text-right tabular-nums">{entry.correctionCount}</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>
					)}
				</div>
			</TabsContent>

			<TabsContent value="usage">
				<div className="flex flex-col gap-4 mt-2">
					<p className="text-sm text-muted-foreground">
						Weekly usage patterns per ingredient, aggregated from the 336-slot usage vector model.
					</p>
					{vectorKeys.length === 0 ? (
						<div className="py-12 text-center text-muted-foreground">No usage data yet.</div>
					) : (
						<>
							<div className="flex flex-wrap gap-2">
								{vectorKeys.map((key) => (
									<button
										key={key}
										onClick={() => setSelectedVector(key)}
										className={cn(
											"rounded-md px-3 py-1.5 text-sm transition-colors border",
											selectedVector === key
												? "bg-foreground text-background border-foreground"
												: "bg-background text-foreground hover:bg-muted",
										)}
									>
										{nameMap.get(key) ?? key}
									</button>
								))}
							</div>
							{selectedVector && analytics?.vectors[selectedVector] && (
								<div className="rounded-lg border p-4">
									<p className="text-sm font-medium mb-2">{nameMap.get(selectedVector) ?? selectedVector}</p>
									<UsageChart vector={analytics.vectors[selectedVector]} />
								</div>
							)}
						</>
					)}
				</div>
			</TabsContent>
		</Tabs>
	);
}
