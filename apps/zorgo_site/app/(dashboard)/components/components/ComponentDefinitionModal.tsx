"use client";

import { useMemo, useEffect, useState } from "react";
import {
	Combobox,
	ComboboxButton,
	ComboboxInput,
	ComboboxOption,
	ComboboxOptions,
	Input,
} from "@headlessui/react";
import { ChevronDown } from "lucide-react";
import type { Component } from "@zorgo";
import { useModalStore, InventoryStore, LocationStore } from "@zorgo";
import ModalBase from "@/components/ModalBase";
import { ComponentRecipeEditor } from "@/components/inventory/ComponentRecipeEditor";

const FIELD =
	"w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors";
const COMBO_OPTIONS =
	"w-[var(--input-width)] border-2 border-faintWhite bg-primaryBg shadow-xl rounded-xl max-h-60 z-[9999] [--anchor-gap:8px] text-white";
const COMBO_OPTION =
	"cursor-default items-center rounded-xl px-4 py-3 select-none text-white data-[selected]:bg-lighterBg data-[focus]:bg-lighterBg/70";
const LABEL = "text-white/60";
const PANEL = "rounded-xl border border-faintWhite bg-lighterBg/60 p-4";

export function ComponentDefinitionModal({ component }: { component?: Component }) {
	const goBack = useModalStore((state) => state.goBack);
	const setWorkingData = useModalStore((state) => state.setWorkingData);
	const addComponent = InventoryStore((state) => state.addComponent);
	const updateComponent = InventoryStore((state) => state.updateComponent);
	const franchiseId = LocationStore((s) => s.franchiseId);

	const workingComponent = useModalStore(
		(state) => state.stack[state.stack.length - 1]?.workingData,
	) as Component | undefined;

	const componentTypes = InventoryStore((state) => state.componentTypes);
	const [query, setQuery] = useState("");
	const isNew = !component;

	useEffect(() => {
		if (!workingComponent) {
			setWorkingData(component ?? { id: 0, name: "", component_type_id: 0 });
		}
	}, [component, setWorkingData, workingComponent]);

	const filteredTypes = useMemo(() => {
		if (!query) return componentTypes;
		return componentTypes.filter((t) =>
			t.type_name.toLowerCase().includes(query.toLowerCase()),
		);
	}, [componentTypes, query]);

	const isModified = useMemo(() => {
		if (!workingComponent) return false;
		if (isNew) return true;
		return JSON.stringify(workingComponent) !== JSON.stringify(component);
	}, [workingComponent, component, isNew]);

	const isValid = useMemo(() => {
		if (!workingComponent) return false;
		return (
			workingComponent.name.trim().length > 0 &&
			workingComponent.component_type_id > 0
		);
	}, [workingComponent]);

	const [saving, setSaving] = useState(false);

	const handleSave = async () => {
		if (!workingComponent) {
			goBack();
			return;
		}
		if (!isValid) return;
		setSaving(true);
		try {
			if (isNew) {
				const created = await addComponent(workingComponent);
				if (!created) {
					window.alert("Failed to create component.");
					return;
				}
			} else if (isModified) {
				const updated = await updateComponent(workingComponent);
				if (!updated) {
					window.alert("Failed to update component.");
					return;
				}
			}
			goBack();
		} finally {
			setSaving(false);
		}
	};

	if (!workingComponent) return null;

	return (
		<ModalBase
			title={isNew ? "New Component" : "Edit Component"}
			description="Configure the component details and recipe."
			saveLabel={saving ? "Saving…" : isModified || isNew ? "Save" : "Close"}
			onSave={handleSave}
			saveDisabled={!isValid || saving}
		>
			<div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto no-scrollbar">
				<div className="grid gap-2">
					<div className={LABEL}>Name</div>
					<Input
						type="text"
						placeholder="e.g. Chicken"
						value={workingComponent.name}
						onChange={(e) =>
							setWorkingData({ ...workingComponent, name: e.target.value })
						}
						className={FIELD}
					/>
				</div>

				<div className="grid gap-2">
					<div className={LABEL}>Component Type</div>
					<Combobox
						as="div"
						className="relative"
						value={workingComponent.component_type_id}
						onChange={(id: number | null) => {
							if (id)
								setWorkingData({
									...workingComponent,
									component_type_id: id,
								});
						}}
						onClose={() => setQuery("")}
					>
						<ComboboxInput
							className={FIELD}
							aria-label="Component Type"
							displayValue={(id: number) =>
								componentTypes.find((t) => t.id === id)?.type_name ?? ""
							}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="Search component types..."
						/>
						<ComboboxButton className="group absolute inset-y-0 right-3 flex items-center text-white/60">
							<ChevronDown className="h-5 w-5" />
						</ComboboxButton>
						<ComboboxOptions anchor="bottom start" className={COMBO_OPTIONS}>
							{filteredTypes.length === 0 && query !== "" ? (
								<div className="relative cursor-default select-none p-4 text-white/50">
									Nothing found.
								</div>
							) : (
								filteredTypes.map((type) => (
									<ComboboxOption
										key={type.id}
										value={type.id}
										className={COMBO_OPTION}
									>
										{type.type_name}
									</ComboboxOption>
								))
							)}
						</ComboboxOptions>
					</Combobox>
				</div>

				<div className="grid gap-2">
					<div className={LABEL}>Measurement type</div>
					<div className="grid grid-cols-2 gap-2">
						{(["weight", "count"] as const).map((type) => (
							<button
								key={type}
								type="button"
								onClick={() =>
									setWorkingData({
										...workingComponent,
										measurement_type: type,
									})
								}
								className={[
									"rounded-xl border-2 py-3 text-sm font-medium capitalize transition-colors",
									workingComponent.measurement_type === type
										? "border-white bg-white text-primaryBg"
										: "border-faintWhite bg-lighterBg text-white/60 hover:text-white",
								].join(" ")}
							>
								{type}
							</button>
						))}
					</div>
				</div>

				{workingComponent.measurement_type === "count" && (
					<div className="grid gap-2">
						<div className={LABEL}>Display unit</div>
						<input
							type="text"
							placeholder='e.g. "pieces", "skewers", "portions"'
							value={workingComponent.display_unit ?? ""}
							onChange={(e) =>
								setWorkingData({
									...workingComponent,
									display_unit: e.target.value || undefined,
								})
							}
							className={FIELD}
						/>
					</div>
				)}

				<div className={`flex items-center justify-between ${PANEL}`}>
					<div>
						<p className="font-medium text-white">Prep ahead</p>
						<p className="text-sm text-white/60">
							{workingComponent.prep_ahead !== false
								? "Batch prep — track stock under Batch Prep at each location."
								: "Fresh prep — capacity comes from Ingredient Inventory."}
						</p>
					</div>
					<button
						type="button"
						role="switch"
						aria-checked={workingComponent.prep_ahead !== false}
						onClick={() =>
							setWorkingData({
								...workingComponent,
								prep_ahead: workingComponent.prep_ahead === false,
							})
						}
						className={[
							"relative h-6 w-11 shrink-0 rounded-full transition-colors",
							workingComponent.prep_ahead !== false ? "bg-white" : "bg-white/20",
						].join(" ")}
					>
						<span
							className={[
								"absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-primaryBg transition-transform",
								workingComponent.prep_ahead !== false ? "translate-x-5" : "",
							].join(" ")}
						/>
					</button>
				</div>

				{!isNew && franchiseId && (
					<div className="grid gap-2">
						<div className={LABEL}>Ingredient recipe</div>
						<ComponentRecipeEditor
							componentId={workingComponent.id}
							componentName={workingComponent.name}
							franchiseId={Number(franchiseId)}
						/>
					</div>
				)}
			</div>
		</ModalBase>
	);
}
