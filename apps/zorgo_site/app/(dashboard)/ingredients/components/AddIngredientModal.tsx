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

const FIELD =
	"w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors";
const COMBO_OPTIONS =
	"w-[var(--input-width)] border-2 border-faintWhite bg-primaryBg shadow-xl rounded-xl max-h-60 z-[9999] [--anchor-gap:8px] text-white";
const COMBO_OPTION =
	"cursor-default items-center rounded-xl px-4 py-3 select-none text-white data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70";
const LABEL = "text-white/60";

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
		>
			<div className="flex flex-col gap-6">
				<div className="grid gap-2">
					<div className={LABEL}>Catalog ingredient</div>
					<Combobox
						as="div"
						className="relative"
						value={selectedIngredient}
						onChange={(val: ZorgoIngredient | null) => setSelectedIngredient(val)}
						onClose={() => setQuery("")}
					>
						<ComboboxInput
							className={FIELD}
							aria-label="Ingredient"
							displayValue={(z: ZorgoIngredient | null) => z?.name ?? ""}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Search catalog (e.g. chicken, rice, cheese)..."
						/>
						<ComboboxButton className="group absolute inset-y-0 right-3 flex items-center text-white/60">
							<ChevronDown className="h-5 w-5" />
						</ComboboxButton>
						<ComboboxOptions anchor="bottom start" className={COMBO_OPTIONS}>
							{filtered.length === 0 && query !== "" ? (
								<div className="relative cursor-default select-none p-4 text-white/50">
									Nothing found in the catalog. Prep recipes like proteins or sauces should be created as Components instead.
								</div>
							) : (
								filtered.map((z) => (
									<ComboboxOption key={z.id} value={z} className={COMBO_OPTION}>
										{z.name}
									</ComboboxOption>
								))
							)}
						</ComboboxOptions>
					</Combobox>
				</div>

				{error && <p className="text-sm text-red-400">{error}</p>}

				{!locationId && (
					<p className="text-sm text-white/60">Select a location first to link an ingredient.</p>
				)}
			</div>
		</ModalBase>
	);
}
