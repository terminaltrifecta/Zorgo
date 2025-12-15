"use client";

import { openComponentModal } from "@/components/ModalMounter";
import { Button } from "@/components/ui/button";
import { AuthStore, ComponentIngredientStore } from "@zorgo/universal";
import { Plus } from "lucide-react";
import React, { useEffect } from "react";

export default function Page() {
	const franchiseId = AuthStore((state) => state.franchiseId);
	const components = ComponentIngredientStore((state) => state.components);
	const componentTypes = ComponentIngredientStore(
		(state) => state.componentTypes
	);
	const start = ComponentIngredientStore((state) => state.start);

	useEffect(() => {
		if (!franchiseId) return;
		(async () => {
			await start();
			console.log("components", components);
			console.log("componentTypes", componentTypes);
		})();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [franchiseId, start]);

	if (!components || !componentTypes) return <div>Loading...</div>;

	const groupedComponents = componentTypes.map((componentType) => ({
		componentType: componentType,
		components: components.filter(
			(component) => component.component_type_id === componentType.id
		),
	}));

	return (
		<div className="mx-auto w-full h-full min-h-screen p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="text-4xl font-black">Manage Components</div>
				<Button
					onClick={() => openComponentModal()}
					className="bg-zirple-200 text-white p-3 rounded-md hover:shadow-md hover:bg-zirple-300 transition"
				>
					<div className="text-lg">Add Component</div>
					<Plus strokeWidth={3} />
				</Button>
			</div>

			{/* a block for each category */}
			{groupedComponents.map(
				(group, index) =>
					group.components.length > 0 && (
						<div className="flex flex-col gap-4 w-full" key={index}>
							<div className="flex justify-between">
								<div className="text-2xl font-bold">
									{group.componentType.type_name}
								</div>
							</div>

							{/* wrapper that contains all items in a category */}
							<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-8 gap-4">
								{group.components.map((component, index) => (
									// the button card for each item
									<Button
										onClick={() => openComponentModal(component.id)}
										className="bg-gray-100 transition hover:bg-gray-200 flex-col gap-2 p-8 py-4 lg:py-8 rounded-lg shadow-lg"
										key={index}
									>
										<div className="text-xl text-fontColor font-bold capitalize">
											{component.name}
										</div>
									</Button>
								))}
							</div>
						</div>
					)
			)}
		</div>
	);
}
