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
	fetchTrackedComponentIds,
} from "@zorgo";
import { openComponentModal } from "@/components/ModalMounter";
import ModalBase from "@/components/ModalBase";

const FIELD =
	"w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors";
const COMBO_OPTIONS =
	"w-[var(--input-width)] border-2 border-faintWhite bg-primaryBg shadow-xl rounded-xl max-h-60 z-[9999] [--anchor-gap:8px] text-white";
const COMBO_OPTION =
	"cursor-default items-center rounded-xl px-4 py-3 select-none text-white data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70";
const LABEL = "text-white/60";

export function AddComponentModal({ prepAheadOnly = false }: { prepAheadOnly?: boolean }) {
	const goBack = useModalStore((state) => state.goBack);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const franchiseId = LocationStore((s) => s.franchiseId);
	const components = InventoryStore((s) => s.components);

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
		fetchTrackedComponentIds(locationId).then(setTrackedIds);
	}, [locationId]);

	const available = useMemo(
		() =>
			components.filter((c) => {
				if (trackedIds.has(c.id)) return false;
				if (prepAheadOnly && c.prep_ahead === false) return false;
				return true;
			}),
		[components, trackedIds, prepAheadOnly],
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
			title={prepAheadOnly ? "Track batch" : "Track Component at Location"}
			description={
				prepAheadOnly
					? "Choose a prep-ahead component to start tracking its batch stock at this location."
					: "Choose an existing franchise component to start tracking its stock here. To define a new prep recipe, create the component first."
			}
			saveLabel={saving ? "Saving..." : "Start tracking"}
			onSave={handleSave}
			saveDisabled={!selected || saving}
		>
			<div className="flex flex-col gap-6">
				<div className="grid gap-2">
					<div className={LABEL}>Component</div>
					<Combobox
						as="div"
						className="relative"
						value={selected}
						onChange={(val: { id: number; name: string } | null) => setSelected(val)}
						onClose={() => setQuery("")}
					>
						<ComboboxInput
							className={FIELD}
							aria-label="Component"
							displayValue={(c: { name: string } | null) => c?.name ?? ""}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Search components..."
						/>
						<ComboboxButton className="group absolute inset-y-0 right-3 flex items-center text-white/60">
							<ChevronDown className="h-5 w-5" />
						</ComboboxButton>
						<ComboboxOptions anchor="bottom start" className={COMBO_OPTIONS}>
							{filtered.length === 0 ? (
								<div className="relative cursor-default select-none p-4 text-white/50">
									{available.length === 0
										? prepAheadOnly
											? "All prep-ahead components are already tracked here."
											: "All components are already tracked here."
										: "Nothing found."}
								</div>
							) : (
								filtered.map((c) => (
									<ComboboxOption key={c.id} value={c} className={COMBO_OPTION}>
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
					className="text-left text-sm text-white/60 underline underline-offset-2 hover:text-white"
				>
					Need a new component? Create one first →
				</button>

				{error && <p className="text-sm text-red-400">{error}</p>}

				{!locationId && (
					<p className="text-sm text-white/60">Select a location first to track a component.</p>
				)}
			</div>
		</ModalBase>
	);
}
