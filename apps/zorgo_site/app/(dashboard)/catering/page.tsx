"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Input } from "@headlessui/react";
import {
	ChevronDown,
	Edit2,
	Plus,
	Save,
	Settings,
	Trash2,
	UtensilsCrossed,
	X,
} from "lucide-react";
import Link from "next/link";
import type { MenuItem } from "@zorgo";
import { AuthStore, InventoryStore, LocationStore, MenuStore } from "@zorgo";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";
import { RuleButton } from "@/app/(dashboard)/menu/components/RuleButton";
import {
	openItemVariantModal,
	openRuleModal,
} from "@/components/ModalMounter";

// Sentinel for unsaved draft items
const NEW_ITEM_ID = -1;

function createDraftItem(): MenuItem {
	return {
		base_item_id: NEW_ITEM_ID,
		name: "",
		franchise_id: 0,
		category_id: 0,
		description: null,
		per_person: true,
		variants: [{ item_id: -1, name: "Standard", price: 0, components: [], rules: [] }],
		rules: [],
	};
}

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
	// For new items: the full draft. For existing items: only name/description tracked here.
	const [working, setWorking] = useState<MenuItem | null>(null);
	const [saving, setSaving] = useState(false);
	const tempVariantIdRef = useRef(-1);

	useEffect(() => {
		if (!franchiseId) return;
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

	// Auto-select first item on load or when the selected item disappears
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

	// (Re)derive working copy when selection changes
	useEffect(() => {
		if (working || isNew) return;
		if (original) setWorking(structuredClone(original));
	}, [working, original, isNew]);

	// Only name and description are edited locally; rules and variants save via modals.
	const dirty = useMemo(() => {
		if (!working || !original) return isNew;
		return (
			working.name.trim() !== original.name.trim() ||
			(working.description ?? "") !== (original.description ?? "")
		);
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

				const { base_item_id: _draftId, ...workingRest } = working;
				const created = await mgmt.createBaseItem({
					...workingRest,
					category_id: categoryId,
					per_person: true,
					rules: [],
				});
				if (!created) return;

				for (const variant of working.variants) {
					if (variant.item_id <= 0) {
						await mgmt.createItemVariant(
							{ ...variant, item_id: 0 },
							created.base_item_id,
						);
					}
				}
				setSelectedId(created.base_item_id);
			} else {
				await mgmt.updateBaseItem({
					...original!,
					name: working.name,
					description: working.description,
				});
			}

			setWorking(null);
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async () => {
		if (!working) return;

		if (isNew) {
			setSelectedId(cateringItems[0]?.base_item_id ?? null);
			setWorking(null);
			return;
		}

		if (!confirm(`Delete "${working.name}"? This removes the item and all of its choice groups.`))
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

	// Draft variant helpers (new items only)
	const handleDraftVariantName = (index: number, name: string) => {
		if (!working) return;
		setWorking({
			...working,
			variants: working.variants.map((v, i) => (i === index ? { ...v, name } : v)),
		});
	};

	const handleDraftVariantPrice = (index: number, dollarValue: string) => {
		if (!working) return;
		const parsed = parseFloat(dollarValue);
		const cents = !isNaN(parsed) ? Math.round(parsed * 100) : 0;
		setWorking({
			...working,
			variants: working.variants.map((v, i) => (i === index ? { ...v, price: cents } : v)),
		});
	};

	const handleAddDraftVariant = () => {
		if (!working) return;
		setWorking({
			...working,
			variants: [
				...working.variants,
				{ item_id: tempVariantIdRef.current--, name: "", price: 0, components: [], rules: [] },
			],
		});
	};

	const handleRemoveDraftVariant = (index: number) => {
		if (!working || working.variants.length <= 1) return;
		setWorking({
			...working,
			variants: working.variants.filter((_, i) => i !== index),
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
			{/* Title */}
			<div className="flex flex-col gap-3">
				<div className="flex items-center justify-between">
					<h1 className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
						<UtensilsCrossed className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
						Catering
					</h1>
					<Link
						href="/catering/settings"
						className="flex items-center gap-2 rounded-full border border-faintWhite px-4 py-2 text-sm font-semibold text-white/70 hover:text-white hover:border-white/70 transition-colors"
					>
						<Settings className="w-4 h-4" />
						Settings
					</Link>
				</div>
				<p className="text-white/60">
					Build per-person catering packages with custom choice groups —
					proteins, sides, and extras customers pick when they order.
				</p>
			</div>

			{/* Sticky action bar */}
			<div className="sticky top-0 z-40 -mx-4 sm:-mx-6 lg:-mx-8 -mt-6 -mb-2 px-4 sm:px-6 lg:px-8 py-4 bg-primaryBg/95 backdrop-blur border-b border-white/10 flex flex-col sm:flex-row sm:items-center gap-3">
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
								<option key={item.base_item_id} value={item.base_item_id} className="capitalize">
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
					<section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
						{/* Item Details */}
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
								onChange={(e) => setWorking({ ...working, name: e.target.value })}
								className="w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
							/>
						</div>

						<div className="grid gap-2">
							<label className="text-sm font-medium text-white/60">Description</label>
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

						{/* Flow Variants */}
						<div className="grid gap-3 border-t border-white/10 pt-6">
							<div className="flex items-center justify-between">
								<div>
									<h3 className="text-lg font-semibold tracking-tight">
										Flow Variants
									</h3>
									<p className="text-xs text-white/40 mt-0.5">
										Price tiers for this package. Edit a variant to configure its
										base components.
									</p>
								</div>
								<Button
									onClick={() => {
										if (isNew) {
											handleAddDraftVariant();
										} else {
											openItemVariantModal(working.base_item_id, undefined);
										}
									}}
									className="flex items-center gap-2 text-sm font-semibold text-white/60 hover:text-white transition-colors"
								>
									<Plus className="w-4 h-4" />
									Add Tier
								</Button>
							</div>

							{isNew ? (
								// Draft variant inline editor (item not yet in DB)
								<div className="flex flex-col gap-2">
									{working.variants.map((variant, index) => (
										<div key={variant.item_id} className="flex items-center gap-3">
											<Input
												value={variant.name}
												onChange={(e) => handleDraftVariantName(index, e.target.value)}
												placeholder={index === 0 ? "Tier name (e.g. Standard)" : `Tier ${index + 1} name`}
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
													defaultValue={variant.price ? (variant.price / 100).toFixed(2) : ""}
													onChange={(e) => handleDraftVariantPrice(index, e.target.value)}
													className="w-28 rounded-xl bg-lighterBg border-2 border-transparent py-2 pl-7 pr-2 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
												/>
											</div>
											{working.variants.length > 1 && (
												<Button
													onClick={() => handleRemoveDraftVariant(index)}
													className="p-2 rounded-xl hover:bg-white/10 text-white/60 hover:text-red-400 transition-colors flex-shrink-0"
												>
													<X className="w-4 h-4" />
												</Button>
											)}
										</div>
									))}
									<p className="text-xs text-white/40">
										Save this item first to configure base components per tier.
									</p>
								</div>
							) : (
								// Existing item: variant rows open ItemVariantModal
								<div className="flex flex-col gap-2">
									{(original?.variants ?? []).map((variant) => (
										<button
											key={variant.item_id}
											type="button"
											onClick={() =>
												openItemVariantModal(working.base_item_id, variant.item_id)
											}
											className="flex items-center justify-between rounded-xl bg-lighterBg/40 border-2 border-transparent hover:border-faintWhite px-4 py-3 transition-colors text-left group"
										>
											<div>
												<span className="font-semibold text-white">
													{variant.name}
												</span>
												{variant.components && variant.components.length > 0 && (
													<span className="ml-2 text-xs text-white/40">
														{variant.components.length} component
														{variant.components.length !== 1 ? "s" : ""}
													</span>
												)}
											</div>
											<div className="flex items-center gap-3">
												<span className="text-white/60 text-sm">
													${(variant.price / 100).toFixed(2)} / person
												</span>
												<Edit2 className="w-4 h-4 text-white/40 group-hover:text-white/70 transition-colors" />
											</div>
										</button>
									))}
								</div>
							)}
						</div>

						{/* Choice Groups */}
						<div className="flex flex-col gap-3 border-t border-white/10 pt-6">
							<div className="flex items-center justify-between">
								<h3 className="text-lg font-semibold tracking-tight">
									Choice Groups
								</h3>
								{!isNew && (
									<Button
										onClick={() =>
											openRuleModal({
												modificationType: "item",
												parentName: working.name,
												parentId: working.base_item_id,
											})
										}
										className="flex items-center gap-2 text-sm font-semibold text-white/60 hover:text-white transition-colors"
									>
										<Plus className="w-4 h-4" />
										Add Group
									</Button>
								)}
							</div>

							{isNew ? (
								<p className="text-white/60 text-sm">
									Save this item first to add choice groups.
								</p>
							) : (original?.rules ?? []).length === 0 ? (
								<p className="text-white/60 text-sm">
									No choice groups yet. Add one so customers can pick their food
									for this package.
								</p>
							) : (
								(original?.rules ?? []).map((rule) => (
									<RuleButton
										key={rule.rule_id}
										rule={rule}
										parentType="item"
										parentName={working.name}
										parentId={working.base_item_id}
										onClick={(r) =>
											openRuleModal({
												modificationType: "item",
												parentName: working.name,
												parentId: working.base_item_id,
												rule: r,
											})
										}
									/>
								))
							)}
						</div>
					</section>
				</div>
			) : cateringItems.length === 0 ? (
				<section className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-white/10 bg-darkerBg/40 p-16 text-center">
					<UtensilsCrossed className="w-12 h-12 text-white/30" />
					<div className="text-xl font-semibold">No catering items yet</div>
					<p className="text-white/60 max-w-[50%]">
						Create your first per-person catering package. You&apos;ll set a
						price per person and add choice groups for customers to build their
						order from.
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
