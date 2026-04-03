"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { InventoryStore, type ForecastItem, type InventoryTransaction } from "@zorgo";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { StatusBadge } from "./StatusBadge";
import { ArrowDown, ArrowUp, Minus, Package, RotateCcw, ShieldAlert, ShieldCheck } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts";

interface DetailPanelProps {
	item: ForecastItem | null;
	locationId: number;
	franchiseId: number;
	onClose: () => void;
}

function makeChartConfig(unit: string): ChartConfig {
	return { stock: { label: `Stock (${unit})`, color: "var(--primary)" } };
}

const txTypeLabel: Record<string, string> = {
	order_deduction: "Order",
	supplier_delivery: "Delivery",
	manual_restock: "Restock",
	manual_correction: "Correction",
	waste: "Waste",
	batch_prep: "Batch Prep",
};

const txTypeIcon: Record<string, typeof ArrowDown> = {
	order_deduction: ArrowDown,
	supplier_delivery: ArrowUp,
	manual_restock: ArrowUp,
	manual_correction: RotateCcw,
	waste: Minus,
	batch_prep: Package,
};

function formatRelativeTime(dateStr: string): string {
	const diff = Date.now() - new Date(dateStr).getTime();
	const mins = Math.floor(diff / 60000);
	if (mins < 1) return "just now";
	if (mins < 60) return `${mins}m ago`;
	const hrs = Math.floor(mins / 60);
	if (hrs < 24) return `${hrs}h ago`;
	return `${Math.floor(hrs / 24)}d ago`;
}

function StockHistoryChart({ transactions, gramsPerUnit }: { transactions: InventoryTransaction[]; gramsPerUnit?: number | null }) {
	const convert = gramsPerUnit && gramsPerUnit > 0 ? (g: number) => g / gramsPerUnit : (g: number) => g;
	const unit = gramsPerUnit && gramsPerUnit > 0 ? "units" : "g";

	const chartData = useMemo(() => {
		if (transactions.length === 0) return [];
		return [...transactions]
			.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
			.map((tx) => {
				const d = new Date(tx.created_at);
				return { label: `${d.getMonth() + 1}/${d.getDate()}`, stock: convert(tx.current_stock) };
			});
	}, [transactions, convert]);

	const config = useMemo(() => makeChartConfig(unit), [unit]);

	if (chartData.length < 2) return null;

	return (
		<ChartContainer config={config} className="h-[180px] w-full">
			<LineChart data={chartData} accessibilityLayer>
				<CartesianGrid vertical={false} />
				<XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" />
				<YAxis tickLine={false} axisLine={false} tickMargin={4} tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`} width={42} />
				<ChartTooltip content={<ChartTooltipContent />} />
				<Line type="monotone" dataKey="stock" stroke="var(--color-stock)" strokeWidth={2} dot={false} />
			</LineChart>
		</ChartContainer>
	);
}

export function DetailPanel({ item, locationId, franchiseId, onClose }: DetailPanelProps) {
	const transactions = InventoryStore((s) => s.transactions);
	const analytics = InventoryStore((s) => s.analytics);
	const [mode, setMode] = useState<"view" | "restock" | "correct">("view");
	const [amount, setAmount] = useState("");
	const [notes, setNotes] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [unitName, setUnitName] = useState("");
	const [unitGrams, setUnitGrams] = useState("");
	const [savingUnit, setSavingUnit] = useState(false);

	useEffect(() => {
		if (!item) return;
		setMode("view");
		setAmount("");
		setNotes("");
		setUnitName("");
		setUnitGrams("");
		setError(null);
		InventoryStore.getState().fetchTransactions(locationId, {
			referenceType: item.referenceType,
			referenceId: item.referenceId,
			limit: 50,
		});
	}, [item, locationId]);

	const confidence = useMemo(() => {
		if (!item || !analytics) return null;
		const key = `${item.referenceType}:${item.referenceId}`;
		return analytics.confidence.find((c) => c.key === key) ?? null;
	}, [item, analytics]);

	const unit = item?.displayUnit ?? "g";
	const gpu = item?.gramsPerUnit;
	const hasConversion = gpu != null && gpu > 0 && unit !== "g";
	const displayUnit = hasConversion ? unit : "g";

	const toGrams = useCallback((displayValue: number) => {
		if (hasConversion) return displayValue * gpu;
		return displayValue;
	}, [hasConversion, gpu]);

	const toDisplay = (grams: number) => {
		if (hasConversion) return grams / gpu;
		return grams;
	};

	const fmtQty = (grams: number) => {
		const val = toDisplay(grams);
		const rounded = val % 1 === 0 ? val.toString() : val.toFixed(1);
		return `${rounded} ${displayUnit}${hasConversion && val !== 1 ? "s" : ""}`;
	};

	const fmt = (val: number | null | undefined) => {
		if (val == null) return null;
		return fmtQty(val);
	};

	const fmtRunout = (h: number | null | undefined) => {
		if (h == null) return null;
		if (h === 0) return "Empty";
		if (h < 24) return `${h.toFixed(1)} hours`;
		return `${(h / 24).toFixed(1)} days`;
	};

	const handleSubmit = useCallback(async () => {
		if (!item || !amount) return;
		const rawInput = parseFloat(amount);
		if (isNaN(rawInput) || rawInput < 0) {
			setError("Please enter a valid number.");
			return;
		}
		setSubmitting(true);
		setError(null);
		try {
			const store = InventoryStore.getState();
			let result;

			if (mode === "correct") {
				result = await store.submitCorrection({
					locationId, franchiseId,
					referenceType: item.referenceType,
					referenceId: item.referenceId,
					referenceName: item.name,
					newStockLevel: toGrams(rawInput),
					displayUnit: item.displayUnit ?? undefined,
					notes: notes || undefined,
				});
			} else {
				result = await store.submitTransaction({
					locationId, franchiseId,
					referenceType: item.referenceType,
					referenceId: item.referenceId,
					referenceName: item.name,
					transactionType: "manual_restock",
					quantityChange: toGrams(rawInput),
					displayUnit: item.displayUnit ?? undefined,
					notes: notes || undefined,
				});
			}

			if (!result) {
				setError("Failed to save. Please try again.");
				return;
			}

			await store.fetchForecast(locationId);
			store.fetchTransactions(locationId, { referenceType: item.referenceType, referenceId: item.referenceId, limit: 50 });
			setAmount("");
			setNotes("");
			setMode("view");
		} catch {
			setError("Something went wrong. Please try again.");
		} finally {
			setSubmitting(false);
		}
	}, [item, amount, notes, mode, locationId, franchiseId, toGrams]);

	const needsUnitSetup = item?.referenceType === "ingredient" && item.gramsPerUnit == null;

	const handleUnitSetup = useCallback(async () => {
		if (!item || !unitName.trim() || !unitGrams) return;
		setSavingUnit(true);
		const ok = await InventoryStore.getState().setupUnit({
			locationIngredientId: item.referenceId,
			unitName: unitName.trim(),
			gramsPerUnit: parseFloat(unitGrams),
			locationId,
		});
		setSavingUnit(false);
		if (ok) {
			setUnitName("");
			setUnitGrams("");
		}
	}, [item, unitName, unitGrams, locationId]);

	return (
		<Dialog open={!!item} onOpenChange={(open) => { if (!open) onClose(); }}>
			<DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col text-foreground">
				{item && (
					<>
						<DialogHeader>
							<DialogTitle className="text-xl">{item.name}</DialogTitle>
							<DialogDescription asChild>
								<div className="flex items-center gap-3">
									<StatusBadge status={item.status} />
									<span>{fmtQty(item.currentStock)}</span>
									{confidence && (
										<span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${confidence.verified ? "bg-emerald-500/10 text-emerald-500" : "bg-amber-500/10 text-amber-500"}`}>
											{confidence.verified
												? <><ShieldCheck className="h-3 w-3" /> Verified</>
												: <><ShieldAlert className="h-3 w-3" /> Unverified estimate</>
											}
										</span>
									)}
								</div>
							</DialogDescription>
						</DialogHeader>

						<div className="flex-1 overflow-y-auto flex flex-col gap-4 pr-1 -mr-1">
							<div className="grid grid-cols-3 gap-3">
								<div className="rounded-lg border p-3">
									<p className="text-xs text-muted-foreground">Comfortable Level</p>
									<p className="text-sm font-semibold tabular-nums mt-1">
										{fmt(item.comfortableLevel) ?? <span className="text-muted-foreground font-normal">Needs more data</span>}
									</p>
								</div>
								<div className="rounded-lg border p-3">
									<p className="text-xs text-muted-foreground">Runout Estimate</p>
									<p className="text-sm font-semibold tabular-nums mt-1">
										{fmtRunout(item.hoursUntilEmpty) ?? <span className="text-muted-foreground font-normal">Needs more data</span>}
									</p>
								</div>
								<div className="rounded-lg border p-3">
									<p className="text-xs text-muted-foreground">Confidence</p>
									<p className="text-sm font-semibold tabular-nums mt-1">
										{confidence?.score != null
											? `${Math.round(confidence.score * 100)}%`
											: <span className="text-muted-foreground font-normal">No data</span>
										}
									</p>
								</div>
							</div>

							<StockHistoryChart transactions={transactions} gramsPerUnit={item.gramsPerUnit} />

							{needsUnitSetup ? (
								<div className="flex flex-col gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
									<p className="text-sm font-medium">Set up units for {item.name}</p>
									<p className="text-xs text-muted-foreground">
										How does this ingredient arrive? Tell us the unit and weight so you can track stock in familiar terms.
									</p>
									<Input
										placeholder='Unit name (e.g. "bag", "case", "box")'
										value={unitName}
										onChange={(e) => setUnitName(e.target.value)}
									/>
									<Input
										type="number"
										placeholder="Grams per unit"
										value={unitGrams}
										onChange={(e) => setUnitGrams(e.target.value)}
										min={1}
										step="any"
									/>
									<Button disabled={!unitName.trim() || !unitGrams || savingUnit} onClick={handleUnitSetup}>
										{savingUnit ? "Saving..." : "Save unit"}
									</Button>
								</div>
							) : mode === "view" ? (
								<div className="flex gap-2">
									<Button variant="outline" className="flex-1" onClick={() => setMode("restock")}>
										<ArrowUp className="h-4 w-4" /> Restock
									</Button>
									<Button variant="outline" className="flex-1" onClick={() => setMode("correct")}>
										<RotateCcw className="h-4 w-4" /> Correct Stock
									</Button>
								</div>
							) : (
								<div className="flex flex-col gap-3 rounded-lg border p-4">
									<p className="text-sm font-medium">
										{mode === "restock" ? "Add stock" : "Set actual stock level"}
									</p>
									<Input
										type="number"
										placeholder={mode === "restock" ? `Amount to add (${displayUnit}s)` : `Actual stock level (${displayUnit}s)`}
										value={amount}
										onChange={(e) => setAmount(e.target.value)}
										min={0}
										step="any"
									/>
									<Input
										placeholder="Notes (optional)"
										value={notes}
										onChange={(e) => setNotes(e.target.value)}
									/>
									{error && <p className="text-sm text-red-500">{error}</p>}
									<div className="flex gap-2">
										<Button variant="outline" className="flex-1" onClick={() => { setMode("view"); setAmount(""); setNotes(""); setError(null); }}>
											Cancel
										</Button>
										<Button className="flex-1" disabled={!amount || submitting} onClick={handleSubmit}>
											{submitting ? "Saving..." : "Save"}
										</Button>
									</div>
								</div>
							)}

							<div className="flex flex-col gap-1">
								<p className="text-sm font-medium mb-1">Recent Activity</p>
								{transactions.length === 0 ? (
									<p className="text-sm text-muted-foreground py-4 text-center">No transactions yet.</p>
								) : (
									transactions.map((tx) => {
										const Icon = txTypeIcon[tx.transaction_type] ?? Minus;
										const isPositive = tx.quantity_change > 0;
										return (
											<div key={tx.id} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted/50 transition-colors">
												<div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
													<Icon className="h-3.5 w-3.5 text-muted-foreground" />
												</div>
												<div className="flex-1 min-w-0">
													<p className="text-sm truncate">{txTypeLabel[tx.transaction_type] ?? tx.transaction_type}</p>
													{tx.notes && <p className="text-xs text-muted-foreground truncate">{tx.notes}</p>}
												</div>
												<div className="text-right shrink-0">
													<p className={`text-sm font-medium tabular-nums ${isPositive ? "text-emerald-500" : "text-red-500"}`}>
														{isPositive ? "+" : ""}{(() => {
															const val = hasConversion ? tx.quantity_change / gpu : tx.quantity_change;
															return val % 1 === 0 ? val : val.toFixed(1);
														})()}
													</p>
													<p className="text-xs text-muted-foreground">{formatRelativeTime(tx.created_at)}</p>
												</div>
											</div>
										);
									})
								)}
							</div>
						</div>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}
