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
import { supabase, useModalStore, LocationStore, InventoryStore } from "@zorgo";
import ModalBase from "@/components/ModalBase";

interface ZorgoIngredient {
	id: number;
	name: string;
}

export function AddIngredientModal() {
	const goBack = useModalStore((state) => state.goBack);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const franchiseId = LocationStore((s) => s.franchiseId);

	const locationId = selectedLocation?.location_id && selectedLocation.location_id !== 0
		? selectedLocation.location_id
		: null;

	const [zorgoIngredients, setZorgoIngredients] = useState<ZorgoIngredient[]>([]);
	const [selectedIngredient, setSelectedIngredient] = useState<ZorgoIngredient | null>(null);
	const [query, setQuery] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		(async () => {
			const { data } = await supabase
				.from("zorgo_ingredients")
				.select("id, name")
				.order("name", { ascending: true });
			if (data) setZorgoIngredients(data);
		})();
	}, []);

	const filtered = useMemo(() => {
		if (!query) return zorgoIngredients;
		return zorgoIngredients.filter((z) =>
			z.name.toLowerCase().includes(query.toLowerCase())
		);
	}, [zorgoIngredients, query]);

	const handleSave = async () => {
		if (!selectedIngredient || !locationId || !franchiseId) return;
		setSaving(true);
		setError(null);

		try {
			let ingredientId: number | null = null;

			const { data: existing } = await supabase
				.from("ingredients")
				.select("id")
				.eq("franchise_id", franchiseId)
				.eq("zorgo_ingredient_id", selectedIngredient.id)
				.maybeSingle();

			if (existing) {
				ingredientId = existing.id;
			} else {
				const { data: created, error: createErr } = await supabase
					.from("ingredients")
					.insert({
						franchise_id: franchiseId,
						zorgo_ingredient_id: selectedIngredient.id,
						is_processed: false,
					})
					.select("id")
					.single();
				if (createErr || !created) {
					console.error("Supabase insert error:", createErr);
					setError(createErr?.message ?? "Failed to create ingredient record.");
					setSaving(false);
					return;
				}
				ingredientId = created.id;
			}

			const { data: existingLi } = await supabase
				.from("location_ingredients")
				.select("location_ingredient_id")
				.eq("location_id", locationId)
				.eq("ingredient_id", ingredientId)
				.maybeSingle();

			if (existingLi) {
				setError("This ingredient already exists at this location.");
				setSaving(false);
				return;
			}

			const { data: createdLi, error: liErr } = await supabase
				.from("location_ingredients")
				.insert({
					location_id: locationId,
					ingredient_id: ingredientId,
					current_quantity: 0,
					low_threshold: 0,
				})
				.select("location_ingredient_id")
				.single();

			if (liErr || !createdLi) {
				setError("Failed to add ingredient to location.");
				setSaving(false);
				return;
			}

			const store = InventoryStore.getState();
			await store.notifyIngredientAdded({
				locationIngredientId: createdLi.location_ingredient_id,
				ingredientName: selectedIngredient.name,
				locationId,
				franchiseId: Number(franchiseId),
			});
			store.bumpIngredientList();
			await store.fetchStock(locationId);
			await store.fetchForecast(locationId);
			goBack();
		} catch {
			setError("Something went wrong.");
		} finally {
			setSaving(false);
		}
	};

	return (
		<ModalBase
			title="Add Ingredient"
			description="Pick an ingredient to track at this location."
			saveLabel={saving ? "Saving..." : "Add Ingredient"}
			onSave={handleSave}
			saveDisabled={!selectedIngredient || saving}
		>
			<div className="flex flex-col gap-6">
				<div className="grid gap-2">
					<label className="text-neutral-800 font-medium">Ingredient</label>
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
							placeholder="Search ingredients..."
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
									Nothing found.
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
					<p className="text-sm text-neutral-600">Select a location first to add an ingredient.</p>
				)}
			</div>
		</ModalBase>
	);
}
