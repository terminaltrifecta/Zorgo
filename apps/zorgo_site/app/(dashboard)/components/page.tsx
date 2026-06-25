"use client";

import { InventoryStore } from "@zorgo/universal";
import { openComponentModal } from "@/components/ModalMounter";
import { Plus } from "lucide-react";

export default function ComponentsPage() {
	const components = InventoryStore((state) => state.components);
	const componentTypes = InventoryStore((state) => state.componentTypes);
	const componentsLoaded = InventoryStore((state) => state.componentsLoaded);

	if (!componentsLoaded || !componentTypes) {
		return <div className="p-8 text-white/60">Loading...</div>;
	}

	const groupedComponents = componentTypes
		.map((componentType) => ({
			componentType,
			components: components.filter((c) => c.component_type_id === componentType.id),
		}))
		.filter((g) => g.components.length > 0);

	const isEmpty = components.length === 0;

	return (
		<div className="mx-auto w-full h-full min-h-screen p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div>
					<div className="text-4xl font-black text-white">Components</div>
					<p className="mt-2 text-sm text-white/60 max-w-xl">
						Define prep recipes and component types for your menu. Track ingredient
						stock under Ingredient Inventory and batch stock under Batch Prep.
					</p>
				</div>
				<button
					type="button"
					onClick={() => openComponentModal()}
					className="inline-flex items-center gap-2 self-start rounded-xl bg-white px-4 py-3 text-sm font-semibold text-primaryBg hover:bg-faintWhite transition"
				>
					Create component
					<Plus className="h-4 w-4" strokeWidth={3} />
				</button>
			</div>

			{isEmpty ? (
				<div className="py-12 text-center text-white/60">
					No components yet. Create a component to define prep recipes for your menu.
				</div>
			) : (
				groupedComponents.map((group) => (
					<div className="flex flex-col gap-4 w-full" key={group.componentType.id}>
						<div className="text-2xl font-bold text-white">
							{group.componentType.type_name}
						</div>
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
							{group.components.map((component) => {
								const isFreshPrep = component.prep_ahead === false;
								return (
									<button
										key={component.id}
										type="button"
										onClick={() => openComponentModal(component)}
										className="group relative bg-white border border-neutral-200 rounded-xl p-4 hover:shadow-md transition shadow-sm text-left text-neutral-900 min-h-[88px]"
									>
										{isFreshPrep && (
											<span className="absolute top-2.5 right-2.5 inline-flex items-center rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide">
												Fresh
											</span>
										)}
										<div className="font-bold text-sm capitalize pr-12">
											{component.name}
										</div>
										<p className="mt-1 text-xs text-neutral-500">
											{isFreshPrep
												? "Stock via Ingredient Inventory"
												: "Track batches per location"}
										</p>
									</button>
								);
							})}
						</div>
					</div>
				))
			)}
		</div>
	);
}
