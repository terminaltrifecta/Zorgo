"use client";

import { useState, useMemo, useEffect } from "react";
import {
	Combobox,
	ComboboxButton,
	ComboboxInput,
	ComboboxOption,
	ComboboxOptions,
} from "@headlessui/react";
import { ChevronDown } from "lucide-react";
import {
	useModalStore,
	LocationStore,
	InventoryStore,
	ComponentIngredientStore,
} from "@zorgo";
import { openComponentModal } from "@/components/ModalMounter";
import ModalBase from "@/components/ModalBase";

export function AddComponentModal() {
	const goBack = useModalStore((state) => state.goBack);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const franchiseId = LocationStore((s) => s.franchiseId);
	const components = ComponentIngredientStore((s) => s.components);

	const locationId =
		selectedLocation?.location_id && selectedLocation.location_id !== 0
			? selectedLocation.location_id
			: null;

	const [trackedIds, setTrackedIds] = useState<Set<number>>(new Set());
	const [selected, setSelected] = useState<{ id: number; name: string } | null>(null);
	const [query, setQuery] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!locationId) return;
		InventoryStore.getState()
			.fetchTrackedComponentIds(locationId)
			.then(setTrackedIds);
	}, [locationId]);

	const available = useMemo(
		() => components.filter((c) => !trackedIds.has(c.id)),
		[components, trackedIds],
	);

	const filtered = useMemo(() => {
		if (!query) return available;
		const q = query.toLowerCase();
		return available.filter((c) => c.name.toLowerCase().includes(q));
	}, [available, query]);

	const handleSave = async () => {
		if (!selected || !locationId || !franchiseId) return;
		setSaving(true);
		setError(null);

		const result = await InventoryStore.getState().trackComponentAtLocation({
			componentId: selected.id,
			componentName: selected.name,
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
			title="Track Component at Location"
			description="Choose an existing franchise component to start tracking its stock here. To define a new prep recipe, create the component first."
			saveLabel={saving ? "Saving..." : "Start tracking"}
			onSave={handleSave}
			saveDisabled={!selected || saving}
		>
			<div className="flex flex-col gap-6">
				<div className="grid gap-2">
					<label className="text-neutral-800 font-medium">Component</label>
					<Combobox
						as="div"
						className="relative"
						value={selected}
						onChange={(val: { id: number; name: string } | null) => setSelected(val)}
						onClose={() => setQuery("")}
					>
						<ComboboxInput
							className="w-full rounded-lg border border-neutral-300 bg-white p-4 text-neutral-900 placeholder:text-neutral-500 outline-none data-[focus]:border-neutral-400 data-[focus]:ring-2 data-[focus]:ring-neutral-200"
							aria-label="Component"
							displayValue={(c: { name: string } | null) => c?.name ?? ""}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Search components..."
						/>
						<ComboboxButton className="group absolute inset-y-0 right-3 flex items-center text-neutral-600">
							<ChevronDown className="h-5 w-5" />
						</ComboboxButton>
						<ComboboxOptions
							anchor="bottom start"
							className="w-[var(--input-width)] border border-neutral-200 bg-white text-neutral-900 shadow-xl rounded-lg max-h-60 z-[9999] [--anchor-gap:8px]"
						>
							{filtered.length === 0 ? (
								<div className="relative cursor-default select-none p-4 text-neutral-500">
									{available.length === 0
										? "All components are already tracked here."
										: "Nothing found."}
								</div>
							) : (
								filtered.map((c) => (
									<ComboboxOption
										key={c.id}
										value={c}
										className="cursor-default items-center rounded-md px-4 py-3 select-none text-neutral-900 data-[selected]:bg-rose-50 data-[focus]:bg-neutral-100"
									>
										{c.name}
									</ComboboxOption>
								))
							)}
						</ComboboxOptions>
					</Combobox>
				</div>

				<button
					type="button"
					onClick={() => {
						goBack();
						openComponentModal();
					}}
					className="text-left text-sm text-neutral-600 underline underline-offset-2 hover:text-neutral-900"
				>
					Need a new component? Create one first →
				</button>

				{error && <p className="text-sm text-red-500">{error}</p>}

				{!locationId && (
					<p className="text-sm text-neutral-600">Select a location first to track a component.</p>
				)}
			</div>
		</ModalBase>
	);
}
