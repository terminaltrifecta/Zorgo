"use client";

import { useEffect, useMemo, useState } from "react";
import { InventoryStore, supabase } from "@zorgo";
import {
	Table,
	TableHeader,
	TableBody,
	TableRow,
	TableHead,
	TableCell,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { CheckCircle2, AlertCircle } from "lucide-react";

interface InventoryInternalsSectionProps {
	locationId: number[];
}

interface NudgeRow {
	id: number;
	component_id: number;
	ingredient_id: number;
	estimated_grams: number;
	notes: string | null;
	created_at: string;
	componentName?: string;
	ingredientName?: string;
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

function formatDate(dateStr: string) {
	const d = new Date(dateStr);
	return d.toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function InventoryInternalsSection({ locationId }: InventoryInternalsSectionProps) {
	const analytics = InventoryStore((s) => s.analytics);
	const analyticsLoading = InventoryStore((s) => s.analyticsLoading);
	const forecast = InventoryStore((s) => s.forecast);
	const [nudgeHistory, setNudgeHistory] = useState<NudgeRow[]>([]);
	const [nudgeLoading, setNudgeLoading] = useState(false);

	const locId = locationId[0];

	useEffect(() => {
		if (!locId) return;
		InventoryStore.getState().fetchAnalytics(locId);
		InventoryStore.getState().fetchStock(locId);
		InventoryStore.getState().fetchForecast(locId);
	}, [locId]);

	useEffect(() => {
		if (!locId) return;
		setNudgeLoading(true);
		(async () => {
			const { data: components } = await supabase
				.from("components")
				.select("id, name")
				.eq("franchise_id", 1);

			const componentIds = (components ?? []).map((c: any) => c.id);
			if (componentIds.length === 0) { setNudgeLoading(false); return; }

			const { data } = await supabase
				.from("serving_size_transactions")
				.select("*")
				.in("component_id", componentIds)
				.eq("source", "algorithmic")
				.order("created_at", { ascending: false })
				.limit(50);

			if (data) {
				const compMap = new Map((components ?? []).map((c: any) => [c.id, c.name]));
				setNudgeHistory(data.map((row: any) => ({
					...row,
					componentName: compMap.get(row.component_id) ?? `#${row.component_id}`,
				})));
			}
			setNudgeLoading(false);
		})();
	}, [locId]);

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

	if (!locId) {
		return <p className="text-sm text-muted-foreground">Select a location to see inventory internals.</p>;
	}

	return (
		<div className="flex flex-col gap-6">
			{/* Nudge History */}
			<div className="flex flex-col gap-2">
				<h3 className="text-base font-semibold">Nudge History</h3>
				<p className="text-sm text-muted-foreground">
					Recent algorithmic serving size adjustments via OLS regression.
				</p>
				{nudgeLoading ? (
					<p className="text-sm text-muted-foreground py-4">Loading...</p>
				) : nudgeHistory.length === 0 ? (
					<p className="text-sm text-muted-foreground py-4">No algorithmic nudges recorded yet.</p>
				) : (
					<div className="rounded-lg border max-h-[300px] overflow-auto">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Component</TableHead>
									<TableHead className="text-right">Est. Grams</TableHead>
									<TableHead>Notes</TableHead>
									<TableHead>Date</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{nudgeHistory.map((row) => (
									<TableRow key={row.id}>
										<TableCell className="font-medium">{row.componentName}</TableCell>
										<TableCell className="text-right tabular-nums">{row.estimated_grams.toFixed(2)}</TableCell>
										<TableCell className="text-muted-foreground text-xs max-w-[200px] truncate">{row.notes ?? "—"}</TableCell>
										<TableCell className="text-xs text-muted-foreground">{formatDate(row.created_at)}</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				)}
			</div>

			{/* Confidence Scores */}
			<div className="flex flex-col gap-2">
				<h3 className="text-base font-semibold">Confidence Scores</h3>
				<p className="text-sm text-muted-foreground">
					How confident the system is in predictions based on correction history.
				</p>
				{analyticsLoading && !analytics ? (
					<p className="text-sm text-muted-foreground py-4">Loading...</p>
				) : sortedConfidence.length === 0 ? (
					<p className="text-sm text-muted-foreground py-4">No confidence data yet.</p>
				) : (
					<div className="rounded-lg border max-h-[300px] overflow-auto">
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

			{/* Usage Vectors */}
			<div className="flex flex-col gap-2">
				<h3 className="text-base font-semibold">Usage Vectors</h3>
				<p className="text-sm text-muted-foreground">
					Raw 336-slot usage vector status per item (30-min windows across a week).
				</p>
				{vectorKeys.length === 0 ? (
					<p className="text-sm text-muted-foreground py-4">No usage vector data yet.</p>
				) : (
					<div className="rounded-lg border max-h-[300px] overflow-auto">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Item</TableHead>
									<TableHead className="text-right">Non-zero Slots</TableHead>
									<TableHead className="text-right">Total Usage (g)</TableHead>
									<TableHead className="text-right">Peak Slot (g)</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{vectorKeys.map((key) => {
									const vec = analytics!.vectors[key] ?? [];
									const nonZero = vec.filter((v) => v > 0).length;
									const total = vec.reduce((a, b) => a + b, 0);
									const peak = vec.length ? Math.max(...vec) : 0;
									return (
										<TableRow key={key}>
											<TableCell className="font-medium">{nameMap.get(key) ?? key}</TableCell>
											<TableCell className="text-right tabular-nums">{nonZero} / 336</TableCell>
											<TableCell className="text-right tabular-nums">{Math.round(total)}g</TableCell>
											<TableCell className="text-right tabular-nums">{peak.toFixed(1)}g</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</Table>
					</div>
				)}
			</div>

			{/* Comfortable Levels */}
			<div className="flex flex-col gap-2">
				<h3 className="text-base font-semibold">Comfortable Levels</h3>
				<p className="text-sm text-muted-foreground">
					Computed comfortable stock level and alert thresholds per item.
				</p>
				{forecast.length === 0 ? (
					<p className="text-sm text-muted-foreground py-4">No forecast data yet.</p>
				) : (
					<div className="rounded-lg border max-h-[300px] overflow-auto">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Item</TableHead>
									<TableHead>Type</TableHead>
									<TableHead className="text-right">Current</TableHead>
									<TableHead className="text-right">Comfortable</TableHead>
									<TableHead className="text-right">Runout</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{forecast.map((f) => (
									<TableRow key={`${f.referenceType}:${f.referenceId}`}>
										<TableCell className="font-medium">{f.name}</TableCell>
										<TableCell className="text-muted-foreground capitalize text-sm">{f.referenceType}</TableCell>
										<TableCell className="text-right tabular-nums">{Math.round(f.currentStock)}g</TableCell>
										<TableCell className="text-right tabular-nums">
											{f.comfortableLevel !== null ? `${Math.round(f.comfortableLevel)}g` : "—"}
										</TableCell>
										<TableCell className="text-right tabular-nums">
											{f.hoursUntilEmpty !== null
												? f.hoursUntilEmpty < 24
													? `${f.hoursUntilEmpty.toFixed(1)}h`
													: `${(f.hoursUntilEmpty / 24).toFixed(1)}d`
												: "—"
											}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</div>
				)}
			</div>
		</div>
	);
}
