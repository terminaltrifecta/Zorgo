"use client";

import type { Component } from "@zorgo";
import { useModalStore, InventoryStore, LocationStore, supabase } from "@zorgo";
import ModalBase from "@/components/ModalBase";
import { ComponentStockSection } from "@/components/inventory/ComponentStockSection";

export function ComponentStockModal({ component }: { component: Component }) {
	const goBack = useModalStore((state) => state.goBack);
	const selectedLocation = LocationStore((s) => s.selectedLocation);

	const handleDelete = async () => {
		if (!selectedLocation?.location_id) return;

		const { data: liRow } = await supabase
			.from("location_components")
			.select("location_component_id")
			.eq("location_id", selectedLocation.location_id)
			.eq("component_id", component.id)
			.maybeSingle();

		if (!liRow) {
			window.alert("This component isn't tracked at the current location.");
			return;
		}

		const confirmed = window.confirm(
			`Stop tracking "${component.name}" at ${selectedLocation.name}? This removes its stock, units, and history at this location only. This cannot be undone.`,
		);
		if (!confirmed) return;

		const result = await InventoryStore.getState().deleteLocationItem({
			kind: "component",
			id: liRow.location_component_id,
			locationId: selectedLocation.location_id,
		});
		if (!result.ok) {
			window.alert(`Could not delete: ${result.error ?? "unknown error"}`);
			return;
		}
		InventoryStore.getState().invalidateComponentList();
		goBack();
	};

	return (
		<ModalBase
			title={component.name}
			description={
				selectedLocation
					? `Batch stock at ${selectedLocation.name}`
					: "Batch stock at this location"
			}
			saveLabel="Close"
			onSave={goBack}
			onDelete={selectedLocation ? handleDelete : undefined}
		>
			<ComponentStockSection
				componentId={component.id}
				componentName={component.name}
				lockLocation
			/>
		</ModalBase>
	);
}
