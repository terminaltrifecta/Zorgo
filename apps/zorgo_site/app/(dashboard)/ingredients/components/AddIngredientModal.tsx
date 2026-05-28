"use client";

import { useState, useEffect, useMemo } from "react";
import {
	Combobox,
	ComboboxButton,
	ComboboxInput,
	ComboboxOption,
	ComboboxOptions,
} from "@headlessui/react";
import { ChevronDown } from "lucide-react";
import { useModalStore, LocationStore, InventoryStore, fetchZorgoIngredients, fetchLocationIngredients } from "@zorgo";
import type { ZorgoIngredient } from "@zorgo/universal/interfaces";
import ModalBase from "@/components/ModalBase";

export function AddIngredientModal() {
	const goBack = useModalStore((state) => state.goBack);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const franchiseId = LocationStore((s) => s.franchiseId);

	const locationId = selectedLocation?.location_id && selectedLocation.location_id !== 0
		? selectedLocation.location_id
		: null;

	const [zorgoIngredients, setZorgoIngredients] = useState<ZorgoIngredient[]>([]);
	const [selectedIngredient, setSelectedIngredient] = useState<ZorgoIngredient | null>(null);
	const [linkedZorgoIds, setLinkedZorgoIds] = useState<Set<number>>(new Set());
	const [query, setQuery] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchZorgoIngredients().then(setZorgoIngredients);
	}, []);

	useEffect(() => {
		if (!franchiseId || !locationId) {
			setLinkedZorgoIds(new Set());
			return;
		}
		let cancelled = false;
		fetchLocationIngredients({ franchiseId: Number(franchiseId), locationId }).then((rows) => {
			if (!cancelled) {
				setLinkedZorgoIds(new Set(rows.map((r) => r.zorgo_ingredient_id)));
			}
		});
		return () => {
			cancelled = true;
		};
	}, [franchiseId, locationId]);

	const filtered = useMemo(() => {
		const available = zorgoIngredients.filter((z) => !linkedZorgoIds.has(z.id));
		if (!query) return available;
		return available.filter((z) =>
			z.name.toLowerCase().includes(query.toLowerCase()),
		);
	}, [zorgoIngredients, linkedZorgoIds, query]);

	const handleSave = async () => {
		if (!selectedIngredient || !locationId || !franchiseId) return;
		setSaving(true);
		setError(null);

		const result = await InventoryStore.getState().addIngredientToLocation({
			zorgoIngredientId: selectedIngredient.id,
			ingredientName: selectedIngredient.name,
			franchiseId: Number(franchiseId),
			locationId,
		});

		setSaving(false);
		if (!result.ok) {
			setError(result.error ?? "Something went wrong.");
			return;
		}
		goBack();
	};

	return (
		<ModalBase
			title="Link Ingredient"
			description="Pick from the Zorgo ingredient catalog to start tracking stock at this location. Custom items like “carne asada” belong in Components, not here."
			saveLabel={saving ? "Saving..." : "Link ingredient"}
			onSave={handleSave}
			saveDisabled={!selectedIngredient || saving}
			variant="light"
		>
			<div className="flex flex-col gap-6">
				<div className="grid gap-2">
					<label className="text-neutral-800 font-medium">Catalog ingredient</label>
					<Combobox
						as="div"
						className="relative"
						value={selectedIngredient}
						onChange={(val: ZorgoIngredient | null) => setSelectedIngredient(val)}
						onClose={() => setQuery("")}
					>
						<ComboboxInput
							className="w-full rounded-lg border border-neutral-300 bg-white p-4 text-neutral-900 placeholder:text-neutral-500 outline-none data-[focus]:border-neutral-400 data-[focus]:ring-2 data-[focus]:ring-neutral-200"
							aria-label="Ingredient"
							displayValue={(z: ZorgoIngredient | null) => z?.name ?? ""}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Search catalog (e.g. chicken, rice, cheese)..."
						/>
						<ComboboxButton className="group absolute inset-y-0 right-3 flex items-center text-neutral-600">
							<ChevronDown className="h-5 w-5" />
						</ComboboxButton>
						<ComboboxOptions
							anchor="bottom start"
							className="w-[var(--input-width)] border border-neutral-200 bg-white text-neutral-900 shadow-xl rounded-lg max-h-60 z-[9999] [--anchor-gap:8px]"
						>
							{filtered.length === 0 && query !== "" ? (
								<div className="relative cursor-default select-none p-4 text-neutral-500">
									Nothing found in the catalog. Prep recipes like proteins or sauces should be created as Components instead.
								</div>
							) : (
								filtered.map((z) => (
									<ComboboxOption
										key={z.id}
										value={z}
										className="cursor-default items-center rounded-md px-4 py-3 select-none text-neutral-900 data-[selected]:bg-rose-50 data-[focus]:bg-neutral-100"
									>
										{z.name}
									</ComboboxOption>
								))
							)}
						</ComboboxOptions>
					</Combobox>
				</div>

				{error && <p className="text-sm text-red-500">{error}</p>}

				{!locationId && (
					<p className="text-sm text-neutral-600">Select a location first to link an ingredient.</p>
				)}
			</div>
		</ModalBase>
	);
}
