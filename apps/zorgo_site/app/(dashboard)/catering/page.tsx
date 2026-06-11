"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Input } from "@headlessui/react";
import {
	ChevronDown,
	Plus,
	Save,
	Trash2,
	UtensilsCrossed,
	X,
} from "lucide-react";
import type { MenuItem, Rule } from "@zorgo";
import { AuthStore, InventoryStore, LocationStore, MenuStore } from "@zorgo";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";
import RuleSectionCard from "./components/RuleSectionCard";

// Sentinel id for an unsaved draft item (real ids are positive)
const NEW_ITEM_ID = -1;

function createDraftItem(): MenuItem {
	return {
		base_item_id: NEW_ITEM_ID,
		name: "",
		franchise_id: 0,
		category_id: 0,
		description: null,
		per_person: true,
		variants: [
			{ item_id: 0, name: "Standard", price: 0, components: [], rules: [] },
		],
		rules: [],
	};
}

// Canonical projection of the fields a user can edit, used for change
// detection. Comparing raw objects is unreliable because the store rehydrates
// items with extra DB columns and null/undefined churn after a save.
function serializeRule(rule: Rule): string {
	return JSON.stringify({
		group_name: rule.group_name.trim(),
		min_selection: rule.min_selection,
		max_selection: rule.max_selection ?? null,
		included_quantity: rule.included_quantity,
		items: [...(rule.items ?? [])]
			.sort((a, b) => a.item_id - b.item_id)
			.map((i) => ({ id: i.item_id, up: i.upcharge_price })),
		components: [...(rule.components ?? [])]
			.sort((a, b) => a.component_id - b.component_id)
			.map((c) => ({ id: c.component_id, up: c.upcharge_price })),
	});
}

function serializeItem(item: MenuItem): string {
	return JSON.stringify({
		name: item.name.trim(),
		description: item.description?.trim() ?? "",
		per_person: item.per_person ?? null,
		variants: [...item.variants]
			.sort((a, b) => a.item_id - b.item_id)
			.map((v) => ({ name: v.name.trim(), price: v.price })),
		rules: [...item.rules]
			.sort((a, b) => (a.rule_id ?? 0) - (b.rule_id ?? 0))
			.map(serializeRule),
	});
}

// New items must land in the reserved Catering category; create it if missing.
async function ensureCateringCategoryId(): Promise<number | null> {
	const findId = () =>
		MenuStore.getState().categories.find(
			(c) => c.name?.trim().toLowerCase() === "catering",
		)?.category_id ?? null;

	const existing = findId();
	if (existing != null) return existing;

	await MenuManagementStore.getState().createCategory("Catering");
	return findId();
}

export default function CateringPage() {
	const user = AuthStore((state) => state.user);
	const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
	const franchiseId = LocationStore((state) => state.franchiseId);
	const items = MenuStore((state) => state.items);

	const [selectedId, setSelectedId] = useState<number | null>(null);
	const [working, setWorking] = useState<MenuItem | null>(null);
	const [saving, setSaving] = useState(false);
	// Unsaved choice groups / variants need locally-unique keys; negative ids
	// mark rows that don't exist in the database yet (insert on save).
	const tempRuleIdRef = useRef(-1);
	const tempVariantIdRef = useRef(-1);

	useEffect(() => {
		if (!franchiseId) return;
		// Ensure MenuStore uses the authenticated franchise (it persists and may rehydrate stale ids)
		MenuStore.getState().setFranchiseId(franchiseId);
		MenuStore.getState().start();
		InventoryStore.getState().loadComponents();
	}, [franchiseId]);

	const cateringItems = useMemo(
		() =>
			items
				.filter((i) => i.per_person === true)
				.sort((a, b) => a.name.localeCompare(b.name)),
		[items],
	);

	const isNew = selectedId === NEW_ITEM_ID;
	const original = useMemo(
		() =>
			selectedId != null && !isNew
				? items.find((i) => i.base_item_id === selectedId)
				: undefined,
		[items, selectedId, isNew],
	);

	// Keep the selection pointing at a real item — covers first load and the
	// selected item being deleted (here or elsewhere).
	useEffect(() => {
		if (isNew) return;
		const exists =
			selectedId != null &&
			cateringItems.some((i) => i.base_item_id === selectedId);
		if (exists) return;

		const fallback = cateringItems[0]?.base_item_id ?? null;
		if (fallback !== selectedId) {
			setSelectedId(fallback);
			setWorking(null);
		}
	}, [cateringItems, selectedId, isNew]);

	// (Re)derive the working copy whenever it has been cleared
	useEffect(() => {
		if (working || isNew) return;
		if (original) setWorking(structuredClone(original));
	}, [working, original, isNew]);

	const dirty = useMemo(() => {
		if (!working) return false;
		if (isNew) return true;
		if (!original) return false;
		return serializeItem(working) !== serializeItem(original);
	}, [working, original, isNew]);

	const canSave = dirty && !!working?.name.trim() && !saving;

	const confirmDiscard = () =>
		!dirty || confirm("You have unsaved changes. Discard them?");

	const handleSelect = (id: number) => {
		if (id === selectedId) return;
		if (!confirmDiscard()) return;
		setSelectedId(id);
		setWorking(null);
	};

	const handleNew = () => {
		if (isNew || !confirmDiscard()) return;
		setSelectedId(NEW_ITEM_ID);
		setWorking(createDraftItem());
	};

	const handleSave = async () => {
		if (!working || !canSave) return;
		setSaving(true);
		try {
			const mgmt = MenuManagementStore.getState();

			if (isNew) {
				const categoryId = await ensureCateringCategoryId();
				if (categoryId == null) return;

				const { base_item_id: _draftId, rules, ...rest } = working;
				const created = await mgmt.createBaseItem({
					...rest,
					category_id: categoryId,
					per_person: true,
					rules: [],
				});
				if (!created) return;

				for (const rule of rules) {
					await mgmt.createRule({
						...rule,
						rule_id: undefined,
						base_item_id: created.base_item_id,
					});
				}
				setSelectedId(created.base_item_id);
			} else {
				// updateBaseItem also pushes name/price edits for existing variants;
				// we only need to add brand-new tiers and remove deleted ones.
				await mgmt.updateBaseItem(working);

				for (const variant of working.variants) {
					if (variant.item_id <= 0) {
						await mgmt.createItemVariant(variant, working.base_item_id);
					}
				}
				for (const variant of original?.variants ?? []) {
					if (
						!working.variants.some((v) => v.item_id === variant.item_id)
					) {
						await mgmt.deleteItemVariant(
							variant.item_id,
							working.base_item_id,
						);
					}
				}

				// Diff choice groups against the saved item
				const before = original?.rules ?? [];
				for (const rule of working.rules) {
					if (!rule.rule_id || rule.rule_id < 0) {
						await mgmt.createRule({
							...rule,
							rule_id: undefined,
							base_item_id: working.base_item_id,
						});
					} else {
						const prev = before.find((r) => r.rule_id === rule.rule_id);
						if (!prev || JSON.stringify(prev) !== JSON.stringify(rule)) {
							await mgmt.updateRule(rule);
						}
					}
				}
				for (const rule of before) {
					if (
						rule.rule_id &&
						!working.rules.some((r) => r.rule_id === rule.rule_id)
					) {
						await mgmt.deleteRule(rule.rule_id);
					}
				}
			}

			// Re-derive the working copy from the store so saved state is canonical
			setWorking(null);
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async () => {
		if (!working) return;

		// Discarding a draft just returns to the first saved item
		if (isNew) {
			setSelectedId(cateringItems[0]?.base_item_id ?? null);
			setWorking(null);
			return;
		}

		if (
			!confirm(
				`Delete "${working.name}"? This removes the item and all of its choice groups.`,
			)
		)
			return;

		const mgmt = MenuManagementStore.getState();
		for (const rule of original?.rules ?? []) {
			if (rule.rule_id) await mgmt.deleteRule(rule.rule_id);
		}
		await mgmt.deleteBaseItem(working.base_item_id);

		const remaining = cateringItems.filter(
			(i) => i.base_item_id !== working.base_item_id,
		);
		setSelectedId(remaining[0]?.base_item_id ?? null);
		setWorking(null);
	};

	const handleAddRule = () => {
		if (!working) return;
		setWorking({
			...working,
			rules: [
				...working.rules,
				{
					rule_id: tempRuleIdRef.current--,
					base_item_id: isNew ? undefined : working.base_item_id,
					group_name: "",
					min_selection: 0,
					max_selection: undefined,
					included_quantity: 3,
					items: [],
					components: [],
				},
			],
		});
	};

	const handlePriceChange = (variantIndex: number, dollarValue: string) => {
		if (!working) return;
		const parsed = parseFloat(dollarValue);
		const cents = !isNaN(parsed) ? Math.round(parsed * 100) : 0;
		setWorking({
			...working,
			variants: working.variants.map((variant, i) =>
				i === variantIndex ? { ...variant, price: cents } : variant,
			),
		});
	};

	const handleVariantName = (variantIndex: number, name: string) => {
		if (!working) return;
		setWorking({
			...working,
			variants: working.variants.map((variant, i) =>
				i === variantIndex ? { ...variant, name } : variant,
			),
		});
	};

	const handleAddVariant = () => {
		if (!working) return;
		setWorking({
			...working,
			variants: [
				...working.variants,
				{
					item_id: tempVariantIdRef.current--,
					name: "",
					price: 0,
					components: [],
					rules: [],
				},
			],
		});
	};

	const handleRemoveVariant = (variantIndex: number) => {
		if (!working || working.variants.length <= 1) return;
		setWorking({
			...working,
			variants: working.variants.filter((_, i) => i !== variantIndex),
		});
	};

	if (!user) {
		return (
			<div className="min-h-screen bg-primaryBg text-white flex flex-row items-center justify-center gap-4 p-6">
				<p className="text-white/60">Please log in to manage catering.</p>
				<Button
					onClick={() => signInWithGoogle()}
					className="rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90"
				>
					Log in
				</Button>
			</div>
		);
	}

	if (!franchiseId) {
		return (
			<div className="min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
				<div className="animate-pulse text-white/60">Loading catering...</div>
			</div>
		);
	}

	return (
		<div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-10">
			{/* Title — scrolls away */}
			<div className="flex flex-col gap-3">
				<h1 className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
					<UtensilsCrossed className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
					Catering
				</h1>
				<p className="text-white/60">
					Build per-person catering packages with custom choice groups —
					proteins, sides, and extras customers pick when they order.
				</p>
			</div>

			{/* Sticky action bar — pins to the top of the scroll area so the dropdown
			    and Save stay reachable no matter how far you scroll. */}
			<div className="sticky top-0 z-40 -mx-4 sm:-mx-6 lg:-mx-8 -mt-6 -mb-2 px-4 sm:px-6 lg:px-8 py-4 bg-primaryBg/95 backdrop-blur border-b border-white/10 flex flex-col sm:flex-row sm:items-center gap-3">
				{/* Catering item dropdown */}
				{(cateringItems.length > 0 || isNew) && (
					<div className="relative w-full sm:w-auto">
						<select
							value={selectedId ?? ""}
							onChange={(e) => handleSelect(parseInt(e.target.value))}
							className="w-full sm:w-auto h-12 capitalize appearance-none rounded-full border border-faintWhite bg-primaryBg pl-5 pr-10 font-semibold shadow-lg cursor-pointer outline-none transition-colors hover:border-white/70 focus:border-white/70"
						>
							{isNew && (
								<option value={NEW_ITEM_ID}>
									{working?.name.trim() || "New catering item"}
								</option>
							)}
							{cateringItems.map((item) => (
								<option
									key={item.base_item_id}
									value={item.base_item_id}
									className="capitalize"
								>
									{item.name}
								</option>
							))}
						</select>
						<ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/70 pointer-events-none" />
					</div>
				)}

				<Button
					onClick={handleNew}
					className="w-full sm:w-auto h-12 flex items-center justify-center gap-2 rounded-full border border-faintWhite px-7 font-semibold shadow-lg transition-colors hover:border-white/70 whitespace-nowrap"
				>
					<Plus className="w-5 h-5 flex-shrink-0" />
					New Item
				</Button>

				{/* Push save state to the far right on wider screens */}
				<div className="hidden sm:block sm:flex-1" />

				{dirty && (
					<span className="text-sm font-semibold text-amber-300 whitespace-nowrap">
						Unsaved changes
					</span>
				)}

				<Button
					onClick={handleSave}
					disabled={!canSave}
					className="w-full sm:w-auto h-12 flex items-center justify-center gap-2 rounded-full bg-white text-primaryBg px-7 font-semibold shadow-lg transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
				>
					<Save className="w-5 h-5 flex-shrink-0" />
					{saving ? "Saving…" : dirty ? "Save" : "Saved"}
				</Button>
			</div>

			{working ? (
				<div className="flex flex-col gap-6">
					{/* Item details */}
					<section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
						<div className="flex justify-between items-center">
							<h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
								Item Details
							</h2>
							<Button
								onClick={handleDelete}
								title={isNew ? "Discard draft" : "Delete catering item"}
								className="p-2 rounded-xl hover:bg-white/10 text-white/60 hover:text-red-400 transition-colors"
							>
								<Trash2 className="w-5 h-5" />
							</Button>
						</div>

						<div className="grid gap-2">
							<label className="text-sm font-medium text-white/60">Name</label>
							<Input
								placeholder="e.g. Taco Bar"
								value={working.name}
								onChange={(e) =>
									setWorking({ ...working, name: e.target.value })
								}
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
							/>
						</div>

						<div className="grid gap-2">
							<label className="text-sm font-medium text-white/60">
								Description
							</label>
							<textarea
								placeholder="Describe this package for customers"
								value={working.description || ""}
								onChange={(e) =>
									setWorking({ ...working, description: e.target.value })
								}
								rows={3}
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white placeholder:text-white/40 resize-none outline-none focus:border-faintWhite transition-colors"
							/>
						</div>

						{working.variants.length === 1 ? (
							<div className="grid gap-2">
								<label className="text-sm font-medium text-white/60">
									Price per person ($)
								</label>
								<div className="flex items-center gap-3">
									<Input
										key={`price-${selectedId}-${working.variants[0]!.item_id}`}
										type="number"
										min={0}
										step="0.01"
										placeholder="0.00"
										defaultValue={
											working.variants[0]!.price
												? (working.variants[0]!.price / 100).toFixed(2)
												: ""
										}
										onChange={(e) => handlePriceChange(0, e.target.value)}
										className="w-full sm:w-48 rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
									/>
									<Button
										onClick={handleAddVariant}
										className="flex items-center gap-1.5 text-sm font-semibold text-white/60 hover:text-white transition-colors whitespace-nowrap"
									>
										<Plus className="w-4 h-4" />
										Add price tier
									</Button>
								</div>
								<p className="text-xs text-white/40">
									Add tiers to offer the same package at different per-person
									prices (e.g. Standard vs Premium).
								</p>
							</div>
						) : (
							<div className="grid gap-3">
								<label className="text-sm font-medium text-white/60">
									Price tiers ($ per person)
								</label>
								{working.variants.map((variant, index) => (
									<div
										key={variant.item_id}
										className="flex items-center gap-3"
									>
										<Input
											value={variant.name}
											onChange={(e) =>
												handleVariantName(index, e.target.value)
											}
											placeholder={`Tier ${index + 1} name (e.g. Premium)`}
											className="flex-1 min-w-0 rounded-xl bg-lighterBg border-2 border-transparent px-4 py-2 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
										/>
										<div className="relative flex-shrink-0">
											<span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50 text-sm">
												$
											</span>
											<Input
												key={`price-${selectedId}-${variant.item_id}`}
												type="number"
												min={0}
												step="0.01"
												placeholder="0.00"
												defaultValue={
													variant.price
														? (variant.price / 100).toFixed(2)
														: ""
												}
												onChange={(e) =>
													handlePriceChange(index, e.target.value)
												}
												className="w-28 rounded-xl bg-lighterBg border-2 border-transparent py-2 pl-7 pr-2 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
											/>
										</div>
										<Button
											onClick={() => handleRemoveVariant(index)}
											title="Remove tier"
											className="p-2 rounded-xl hover:bg-white/10 text-white/60 hover:text-red-400 transition-colors flex-shrink-0"
										>
											<X className="w-4 h-4" />
										</Button>
									</div>
								))}
								<Button
									onClick={handleAddVariant}
									className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 p-3 text-sm font-semibold text-white/60 transition-colors hover:border-faintWhite hover:text-white"
								>
									<Plus className="w-4 h-4" />
									Add Price Tier
								</Button>
							</div>
						)}

						{/* Choice groups — slim rows nested inside the item card */}
						<div className="flex flex-col gap-3 border-t border-white/10 pt-6">
							<div className="flex items-center justify-between">
								<h3 className="text-lg font-semibold tracking-tight">
									Choice Groups
								</h3>
								<span className="text-sm text-white/50">
									{working.rules.length}{" "}
									{working.rules.length === 1 ? "group" : "groups"}
								</span>
							</div>

							{working.rules.length === 0 && (
								<p className="text-white/60 text-sm">
									No choice groups yet. Add one so customers can pick their
									food for this package.
								</p>
							)}

							{working.rules.map((rule, index) => {
								const savedRule = original?.rules?.find(
									(r) => r.rule_id === rule.rule_id,
								);
								const saveState =
									isNew ||
									!rule.rule_id ||
									rule.rule_id < 0 ||
									!savedRule ||
									serializeRule(savedRule) !== serializeRule(rule)
										? "unsaved"
										: "saved";

								return (
									<RuleSectionCard
										key={rule.rule_id ?? `rule-${index}`}
										rule={rule}
										saveState={saveState}
										onChange={(updated) =>
											setWorking({
												...working,
												rules: working.rules.map((r, i) =>
													i === index ? updated : r,
												),
											})
										}
										onDelete={() =>
											setWorking({
												...working,
												rules: working.rules.filter((_, i) => i !== index),
											})
										}
									/>
								);
							})}

							<Button
								onClick={handleAddRule}
								className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 p-4 font-semibold text-white/60 transition-colors hover:border-faintWhite hover:text-white"
							>
								<Plus className="w-5 h-5" />
								Add Choice Group
							</Button>
						</div>
					</section>
				</div>
			) : cateringItems.length === 0 ? (
				/* Empty state — no catering items yet */
				<section className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-white/10 bg-darkerBg/40 p-16 text-center">
					<UtensilsCrossed className="w-12 h-12 text-white/30" />
					<div className="text-xl font-semibold">No catering items yet</div>
					<p className="text-white/60 max-w-[50%]">
						Create your first per-person catering package. You&apos;ll set a
						price per person and add choice groups for customers to build
						their order from.
					</p>
					<Button
						onClick={handleNew}
						className="flex items-center justify-center gap-2 rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90"
					>
						<Plus className="w-5 h-5" />
						New Catering Item
					</Button>
				</section>
			) : (
				<div className="flex items-center justify-center p-16">
					<div className="animate-pulse text-white/60">Loading item...</div>
				</div>
			)}
		</div>
	);
}
