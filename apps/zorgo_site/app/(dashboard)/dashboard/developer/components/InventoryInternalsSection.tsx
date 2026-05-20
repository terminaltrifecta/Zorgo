"use client";

import { useEffect, useMemo, useState } from "react";
import { InventoryStore, supabase } from "@zorgo";
import { useGetSelectedLocation } from "@zorgo/universal/store/LocationStore";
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
	previousGrams: number | null;
	periodCount: number | null;
}

interface LiveServingRow {
	componentId: number;
	ingredientId: number;
	componentName: string;
	ingredientName: string;
	gramsPerServing: number;
	lastNudgedAt: string | null;
	lastNudgeDelta: number | null;
}

interface ItemNudgeRow {
	id: number;
	item_id: number;
	component_id: number;
	estimated_servings: number;
	previous_servings: number | null;
	period_count: number | null;
	notes: string | null;
	created_at: string;
	itemName?: string;
	componentName?: string;
}

/**
 * The nudging worker writes notes in the form
 *   "NNLS from {N} periods (was {X}g)"
 * Pull those structured fields back out so the UI can render the actual delta
 * instead of dumping the raw note string.
 */
function parseNudgeNotes(notes: string | null): {
	previousGrams: number | null;
	periodCount: number | null;
} {
	if (!notes) return { previousGrams: null, periodCount: null };
	const periodsMatch = notes.match(/from\s+(\d+)\s+periods/i);
	const wasMatch = notes.match(/was\s+([\d.]+)\s*g/i);
	return {
		periodCount: periodsMatch ? Number(periodsMatch[1]) : null,
		previousGrams: wasMatch ? Number(wasMatch[1]) : null,
	};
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
	const selectedLocation = useGetSelectedLocation();
	const franchiseId = selectedLocation?.franchise_id ?? null;
	const [nudgeHistory, setNudgeHistory] = useState<NudgeRow[]>([]);
	const [nudgeLoading, setNudgeLoading] = useState(false);
	const [liveServings, setLiveServings] = useState<LiveServingRow[]>([]);
	const [liveLoading, setLiveLoading] = useState(false);
	const [itemNudges, setItemNudges] = useState<ItemNudgeRow[]>([]);
	const [itemNudgesLoading, setItemNudgesLoading] = useState(false);

	const locId = locationId[0];

	useEffect(() => {
		if (!locId) return;
		InventoryStore.getState().fetchAnalytics(locId);
		InventoryStore.getState().fetchStock(locId);
		InventoryStore.getState().fetchForecast(locId);
	}, [locId]);

	useEffect(() => {
		if (!locId || !franchiseId) return;
		setNudgeLoading(true);
		(async () => {
			const { data: components } = await supabase
				.from("components")
				.select("id, name")
				.eq("franchise_id", franchiseId);

			const componentIds = (components ?? []).map((c: any) => c.id);
			if (componentIds.length === 0) { setNudgeLoading(false); return; }

			const { data } = await supabase
				.from("serving_size_transactions")
				.select("*")
				.in("component_id", componentIds)
				.eq("source", "algorithmic")
				.order("created_at", { ascending: false })
				.limit(50);

			if (!data) { setNudgeLoading(false); return; }

			const ingredientIds = Array.from(
				new Set(
					data
						.map((r: any) => r.ingredient_id)
						.filter((id: any): id is number => typeof id === "number"),
				),
			);
			const { data: ingredients } =
				ingredientIds.length > 0
					? await supabase
							.from("ingredients")
							.select("ingredient_id, name")
							.in("ingredient_id", ingredientIds)
					: { data: [] as any[] };

			const compMap = new Map((components ?? []).map((c: any) => [c.id, c.name]));
			const ingMap = new Map(
				(ingredients ?? []).map((i: any) => [i.ingredient_id, i.name]),
			);

			setNudgeHistory(
				data.map((row: any) => {
					const parsed = parseNudgeNotes(row.notes);
					return {
						...row,
						componentName: compMap.get(row.component_id) ?? `#${row.component_id}`,
						ingredientName: ingMap.get(row.ingredient_id) ?? `#${row.ingredient_id}`,
						previousGrams: parsed.previousGrams,
						periodCount: parsed.periodCount,
					};
				}),
			);
			setNudgeLoading(false);
		})();
	}, [locId, franchiseId]);

	/**
	 * Item-level nudges: the second NNLS pass that learns
	 * `item_components.servings_per_item` from prep-ahead component depletion.
	 */
	useEffect(() => {
		if (!franchiseId) return;
		setItemNudgesLoading(true);
		(async () => {
			const { data: components } = await supabase
				.from("components")
				.select("id, name")
				.eq("franchise_id", franchiseId);
			const componentIds = (components ?? []).map((c: any) => c.id);
			if (componentIds.length === 0) {
				setItemNudges([]);
				setItemNudgesLoading(false);
				return;
			}

			const { data } = await supabase
				.from("item_servings_transactions")
				.select("*")
				.in("component_id", componentIds)
				.eq("source", "algorithmic")
				.order("created_at", { ascending: false })
				.limit(50);

			if (!data?.length) {
				setItemNudges([]);
				setItemNudgesLoading(false);
				return;
			}

			const itemIds = Array.from(new Set(data.map((r: any) => r.item_id)));
			const { data: items } =
				itemIds.length > 0
					? await supabase
							.from("items")
							.select("item_id, name, base_items(name)")
							.in("item_id", itemIds)
					: { data: [] as any[] };

			const compMap = new Map((components ?? []).map((c: any) => [c.id, c.name]));
			const itemMap = new Map(
				(items ?? []).map((i: any) => {
					const variantName = i.name?.trim();
					const baseName = i.base_items?.name?.trim();
					const display = baseName
						? variantName && variantName !== baseName
							? `${variantName} ${baseName}`
							: baseName
						: (variantName ?? `#${i.item_id}`);
					return [i.item_id, display];
				}),
			);

			setItemNudges(
				data.map((row: any) => ({
					...row,
					itemName: itemMap.get(row.item_id) ?? `#${row.item_id}`,
					componentName: compMap.get(row.component_id) ?? `#${row.component_id}`,
				})),
			);
			setItemNudgesLoading(false);
		})();
	}, [franchiseId]);

	/**
	 * Live grams-per-serving: the values the system is *actually using right now*
	 * for inventory deductions and forecasting. Joined with the most recent
	 * algorithmic nudge so you can see when each value last moved.
	 */
	useEffect(() => {
		if (!franchiseId) return;
		setLiveLoading(true);
		(async () => {
			const { data: components } = await supabase
				.from("components")
				.select("id, name")
				.eq("franchise_id", franchiseId);

			const componentIds = (components ?? []).map((c: any) => c.id);
			if (componentIds.length === 0) {
				setLiveServings([]);
				setLiveLoading(false);
				return;
			}

			const { data: rows } = await supabase
				.from("component_ingredients")
				.select("component_id, ingredient_id, grams_per_serving")
				.in("component_id", componentIds)
				.gt("grams_per_serving", 0);

			if (!rows?.length) {
				setLiveServings([]);
				setLiveLoading(false);
				return;
			}

			const ingredientIds = Array.from(
				new Set(rows.map((r: any) => r.ingredient_id)),
			);
			const [{ data: ingredients }, { data: lastNudges }] = await Promise.all([
				supabase
					.from("ingredients")
					.select("ingredient_id, name")
					.in("ingredient_id", ingredientIds),
				supabase
					.from("serving_size_transactions")
					.select("component_id, ingredient_id, estimated_grams, notes, created_at")
					.in("component_id", componentIds)
					.eq("source", "algorithmic")
					.order("created_at", { ascending: false }),
			]);

			const compMap = new Map((components ?? []).map((c: any) => [c.id, c.name]));
			const ingMap = new Map(
				(ingredients ?? []).map((i: any) => [i.ingredient_id, i.name]),
			);
			const lastNudgeMap = new Map<string, { at: string; delta: number | null }>();
			for (const tx of lastNudges ?? []) {
				const key = `${tx.component_id}:${tx.ingredient_id}`;
				if (lastNudgeMap.has(key)) continue;
				const parsed = parseNudgeNotes(tx.notes);
				const delta =
					parsed.previousGrams !== null
						? tx.estimated_grams - parsed.previousGrams
						: null;
				lastNudgeMap.set(key, { at: tx.created_at, delta });
			}

			/**
			 * Defensive dedupe: the table is keyed on (component_id, ingredient_id)
			 * conceptually, but production data can have stray duplicate rows.
			 * Collapse them so the UI table has a single authoritative entry per
			 * (component, ingredient) pair, keeping the highest grams_per_serving
			 * since that matches what the system would deduct on the larger end.
			 */
			const dedup = new Map<string, LiveServingRow>();
			for (const r of rows as any[]) {
				const key = `${r.component_id}:${r.ingredient_id}`;
				const last = lastNudgeMap.get(key);
				const candidate: LiveServingRow = {
					componentId: r.component_id,
					ingredientId: r.ingredient_id,
					componentName: compMap.get(r.component_id) ?? `#${r.component_id}`,
					ingredientName: ingMap.get(r.ingredient_id) ?? `#${r.ingredient_id}`,
					gramsPerServing: r.grams_per_serving,
					lastNudgedAt: last?.at ?? null,
					lastNudgeDelta: last?.delta ?? null,
				};
				const existing = dedup.get(key);
				if (!existing || candidate.gramsPerServing > existing.gramsPerServing) {
					dedup.set(key, candidate);
				}
			}
			const built = Array.from(dedup.values()).sort((a, b) => {
				if (a.componentName !== b.componentName) {
					return a.componentName.localeCompare(b.componentName);
				}
				return a.ingredientName.localeCompare(b.ingredientName);
			});
			setLiveServings(built);
			setLiveLoading(false);
		})();
	}, [franchiseId]);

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
					Each row is one NNLS-driven correction to grams-per-serving. Before is what the
					system used previously; After is the new estimate the regression chose. Δ shows
					the magnitude of the change so you can spot drift quickly.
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
									<TableHead>Ingredient</TableHead>
									<TableHead className="text-right">Before</TableHead>
									<TableHead className="text-right">After</TableHead>
									<TableHead className="text-right">Δ</TableHead>
									<TableHead className="text-right">Periods</TableHead>
									<TableHead>Date</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{nudgeHistory.map((row) => {
									const before = row.previousGrams;
									const after = row.estimated_grams;
									const delta = before !== null ? after - before : null;
									const pct =
										before !== null && before > 0
											? (delta! / before) * 100
											: null;
									const trendColor =
										delta === null
											? "text-muted-foreground"
											: delta > 0
												? "text-amber-500"
												: delta < 0
													? "text-emerald-500"
													: "text-muted-foreground";
									return (
										<TableRow key={row.id}>
											<TableCell className="font-medium">{row.componentName}</TableCell>
											<TableCell className="text-muted-foreground text-sm">
												{row.ingredientName ?? "—"}
											</TableCell>
											<TableCell className="text-right tabular-nums text-muted-foreground">
												{before !== null ? `${before.toFixed(1)}g` : "—"}
											</TableCell>
											<TableCell className="text-right tabular-nums font-medium">
												{after.toFixed(1)}g
											</TableCell>
											<TableCell className={cn("text-right tabular-nums text-sm", trendColor)}>
												{delta === null
													? "—"
													: `${delta > 0 ? "+" : ""}${delta.toFixed(1)}g${pct !== null ? ` (${pct > 0 ? "+" : ""}${pct.toFixed(0)}%)` : ""}`}
											</TableCell>
											<TableCell className="text-right tabular-nums text-muted-foreground text-sm">
												{row.periodCount ?? "—"}
											</TableCell>
											<TableCell className="text-xs text-muted-foreground">{formatDate(row.created_at)}</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</Table>
					</div>
				)}
			</div>

			{/* Item-Level Recipe Nudges */}
			<div className="flex flex-col gap-2">
				<h3 className="text-base font-semibold">Item-Level Recipe Nudges</h3>
				<p className="text-sm text-muted-foreground">
					The companion regression that calibrates how many servings of a prep-ahead
					component go into one menu item. Owners declare which components are in a
					recipe; this NNLS pass learns the actual quantity from real depletion.
				</p>
				{itemNudgesLoading ? (
					<p className="text-sm text-muted-foreground py-4">Loading...</p>
				) : itemNudges.length === 0 ? (
					<p className="text-sm text-muted-foreground py-4">
						No item-level nudges recorded yet. Need a few paid orders and at least one
						manual stock correction on a prep-ahead component.
					</p>
				) : (
					<div className="rounded-lg border max-h-[300px] overflow-auto">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Item</TableHead>
									<TableHead>Component</TableHead>
									<TableHead className="text-right">Before</TableHead>
									<TableHead className="text-right">After</TableHead>
									<TableHead className="text-right">Δ</TableHead>
									<TableHead className="text-right">Periods</TableHead>
									<TableHead>Date</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{itemNudges.map((row) => {
									const before = row.previous_servings;
									const after = row.estimated_servings;
									const delta = before !== null ? after - before : null;
									const pct =
										before !== null && before > 0
											? (delta! / before) * 100
											: null;
									const trendColor =
										delta === null
											? "text-muted-foreground"
											: delta > 0
												? "text-amber-500"
												: delta < 0
													? "text-emerald-500"
													: "text-muted-foreground";
									return (
										<TableRow key={row.id}>
											<TableCell className="font-medium">{row.itemName}</TableCell>
											<TableCell className="text-muted-foreground text-sm">{row.componentName}</TableCell>
											<TableCell className="text-right tabular-nums text-muted-foreground">
												{before !== null ? before.toFixed(2) : "—"}
											</TableCell>
											<TableCell className="text-right tabular-nums font-medium">
												{after.toFixed(2)}
											</TableCell>
											<TableCell className={cn("text-right tabular-nums text-sm", trendColor)}>
												{delta === null
													? "—"
													: `${delta > 0 ? "+" : ""}${delta.toFixed(2)}${pct !== null ? ` (${pct > 0 ? "+" : ""}${pct.toFixed(0)}%)` : ""}`}
											</TableCell>
											<TableCell className="text-right tabular-nums text-muted-foreground text-sm">
												{row.period_count ?? "—"}
											</TableCell>
											<TableCell className="text-xs text-muted-foreground">{formatDate(row.created_at)}</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</Table>
					</div>
				)}
			</div>

			{/* Live Grams-per-Serving */}
			<div className="flex flex-col gap-2">
				<h3 className="text-base font-semibold">Live Grams-per-Serving</h3>
				<p className="text-sm text-muted-foreground">
					What the system is actually using right now to deduct ingredients and forecast
					runout. Each row is one (component, ingredient) recipe entry; "Last nudged" is
					blank when the value still matches the original recipe and has never been
					corrected algorithmically.
				</p>
				{liveLoading ? (
					<p className="text-sm text-muted-foreground py-4">Loading...</p>
				) : liveServings.length === 0 ? (
					<p className="text-sm text-muted-foreground py-4">
						No serving sizes configured for this franchise.
					</p>
				) : (
					<div className="rounded-lg border max-h-[300px] overflow-auto">
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Component</TableHead>
									<TableHead>Ingredient</TableHead>
									<TableHead className="text-right">g / serving</TableHead>
									<TableHead className="text-right">Last nudge Δ</TableHead>
									<TableHead>Last nudged</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{liveServings.map((row) => {
									const trendColor =
										row.lastNudgeDelta === null
											? "text-muted-foreground"
											: row.lastNudgeDelta > 0
												? "text-amber-500"
												: row.lastNudgeDelta < 0
													? "text-emerald-500"
													: "text-muted-foreground";
									return (
										<TableRow
											key={`${row.componentId}:${row.ingredientId}`}
										>
											<TableCell className="font-medium">{row.componentName}</TableCell>
											<TableCell className="text-muted-foreground text-sm">{row.ingredientName}</TableCell>
											<TableCell className="text-right tabular-nums font-medium">
												{row.gramsPerServing.toFixed(1)}g
											</TableCell>
											<TableCell className={cn("text-right tabular-nums text-sm", trendColor)}>
												{row.lastNudgeDelta === null
													? "—"
													: `${row.lastNudgeDelta > 0 ? "+" : ""}${row.lastNudgeDelta.toFixed(1)}g`}
											</TableCell>
											<TableCell className="text-xs text-muted-foreground">
												{row.lastNudgedAt ? formatDate(row.lastNudgedAt) : "—"}
											</TableCell>
										</TableRow>
									);
								})}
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
