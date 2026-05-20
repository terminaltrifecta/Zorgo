"use client";

import { useEffect, useState } from "react";
import { InventoryStore, supabase } from "@zorgo";
import { useGetSelectedLocation } from "@zorgo/universal/store/LocationStore";
import { Button } from "@/components/ui/button";

interface Props {
	locationId: number[];
}

interface PickerItem {
	item_id: number;
	name: string;
	componentCount: number;
}

export function InventoryDevToolsSection({ locationId }: Props) {
	const locId = locationId[0];
	const selectedLocation = useGetSelectedLocation();
	const franchiseId = selectedLocation?.franchise_id ?? null;

	const [items, setItems] = useState<PickerItem[]>([]);
	const [pickedId, setPickedId] = useState<number | null>(null);
	const [quantity, setQuantity] = useState("1");
	const [busy, setBusy] = useState<"order" | "nudge" | null>(null);
	const [log, setLog] = useState<string[]>([]);

	useEffect(() => {
		let cancelled = false;
		if (!franchiseId) return;
		(async () => {
			// items are franchise-scoped through base_items, not items.franchise_id
			const { data: baseRows, error: baseErr } = await supabase
				.from("base_items")
				.select("base_item_id, franchise_id")
				.eq("franchise_id", franchiseId);

			if (baseErr || !baseRows?.length) {
				if (!cancelled) {
					setItems([]);
					setPickedId(null);
				}
				return;
			}

			const baseIds = baseRows
				.map((r: any) => r.base_item_id)
				.filter((id: any) => typeof id === "number");

			const { data: itemRows, error: itemsErr } = await supabase
				.from("items")
				.select("item_id, name, base_item_id")
				.in("base_item_id", baseIds)
				.order("name");

			// Legacy fallback for older schema where items are keyed directly by item_id.
			let resolvedItemRows = itemRows as Array<any> | null;
			if (itemsErr) {
				const legacyIds = baseRows
					.map((r: any) => r.item_id)
					.filter((id: any) => typeof id === "number");
				if (legacyIds.length > 0) {
					const { data: legacyRows } = await supabase
						.from("items")
						.select("item_id, name")
						.in("item_id", legacyIds)
						.order("name");
					resolvedItemRows = legacyRows as Array<any> | null;
				}
			}

			if (cancelled || !resolvedItemRows?.length) return;

			const ids = resolvedItemRows.map((r: any) => r.item_id);
			const { data: links } = await supabase
				.from("item_components")
				.select("item_id")
				.in("item_id", ids);
			const counts = new Map<number, number>();
			for (const l of links ?? []) {
				counts.set(l.item_id, (counts.get(l.item_id) ?? 0) + 1);
			}

			const enriched = resolvedItemRows
				.map((r: any) => ({
					item_id: r.item_id,
					name: r.name,
					componentCount: counts.get(r.item_id) ?? 0,
				}))
				.filter((r) => r.componentCount > 0);
			if (cancelled) return;
			setItems(enriched);
			setPickedId((prev) => prev ?? enriched[0]?.item_id ?? null);
		})();
		return () => {
			cancelled = true;
		};
	}, [franchiseId]);

	const append = (line: string) =>
		setLog((prev) => [`${new Date().toLocaleTimeString()} — ${line}`, ...prev].slice(0, 8));

	const placeOrder = async () => {
		if (!locId || !pickedId) return;
		setBusy("order");
		const result = await InventoryStore.getState().devSimulateOrder({
			locationId: locId,
			itemId: pickedId,
			quantity: Number(quantity) || 1,
		});
		setBusy(null);
		if (result.ok) {
			append(
				`Order #${result.orderId}: ${result.quantity}× ${result.itemName} — order_item_components written`,
			);
		} else {
			append(`Order failed: ${result.error}`);
		}
	};

	const runNudging = async () => {
		if (!locId) return;
		setBusy("nudge");
		const result = await InventoryStore.getState().devRunNudging(locId);
		setBusy(null);
		if (result.ok) {
			append(`Nudging done: ${result.updated} updated, ${result.skipped} skipped`);
		} else {
			append(`Nudging failed: ${result.error}`);
		}
	};

	if (!locId) {
		return (
			<p className="text-sm text-foreground/70">
				Pick a single location to use the test tools.
			</p>
		);
	}

	const inputClass =
		"h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground placeholder:text-foreground/50";

	return (
		<div className="flex flex-col gap-4 text-foreground">
			<p className="text-sm text-foreground/70 text-white">
				Place a synthetic order for a real menu item. The order goes through{" "}
				<code className="font-mono text-xs text-white">orders → order_items → order_item_components</code>,
				which is exactly what the nightly nudging routine regresses against. After a few orders
				and at least one manual stock correction, click <strong>Run nudging now</strong> and you
				should see grams-per-serving adjust.
			</p>

			<div className="flex flex-wrap items-end gap-3">
				<div className="flex flex-col gap-1">
					<label className="text-xs text-foreground/60 text-white">Menu item</label>
					<select
						value={pickedId ?? ""}
						onChange={(e) => setPickedId(Number(e.target.value))}
						className={`${inputClass} min-w-56`}
					>
						{items.length === 0 && <option value="">No items with components</option>}
						{items.map((it) => (
							<option key={it.item_id} value={it.item_id}>
								{it.name} ({it.componentCount} components)
							</option>
						))}
					</select>
				</div>
				<div className="flex flex-col gap-1">
					<label className="text-xs text-foreground/60">Quantity</label>
					<input
						type="number"
						min={1}
						value={quantity}
						onChange={(e) => setQuantity(e.target.value)}
						className={`${inputClass} w-24`}
					/>
				</div>
				<Button onClick={placeOrder} disabled={busy !== null || !pickedId} className="h-9 bg-black text-white border-white hover:bg-white hover:text-black">
					{busy === "order" ? "Placing..." : "Place test order"}
				</Button>
				<Button
					onClick={runNudging}
					disabled={busy !== null}
					className="h-9 bg-foreground/10 text-foreground hover:bg-foreground/15 border border-input bg-black text-white"
				>
					{busy === "nudge" ? "Running..." : "Run nudging now"}
				</Button>
			</div>

			{log.length > 0 && (
				<div className="rounded-md border border-input bg-muted/40 p-3 text-xs font-mono leading-relaxed text-foreground">
					{log.map((line, i) => (
						<div key={i}>{line}</div>
					))}
				</div>
			)}
		</div>
	);
}
