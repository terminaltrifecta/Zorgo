"use client";

import { openComponentModal } from "@/components/ModalMounter";
import { Button } from "@/components/ui/button";
import { AuthStore } from "@zorgo/universal";
import useCIStore from "@zorgo/universal/store/ComponentIngredientStore";
import { Plus } from "lucide-react";
import React, { useEffect } from "react";

export default function page() {
	const franchiseId = AuthStore((state) => state.franchiseId);
	const components = useCIStore((state) => state.components);
	const componentTypes = useCIStore((state) => state.componentTypes);
	const start = useCIStore((state) => state.start);

	useEffect(() => {
		if (!franchiseId) return;
		(async () => {
			await start();
			console.log("components", components);
			console.log("componentTypes", componentTypes);
		})();
	}, [franchiseId]);

	if (!components || !componentTypes) return <div>Loading...</div>;

	const groupedComponents = componentTypes.map((componentType) => ({
		componentType: componentType,
		components: components.filter(
			(component) => component.component_type_id === componentType.id
		),
	}));

	return (
		<div className="w-full h-full min-h-screen p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="text-4xl font-black">Manage Components</div>
			</div>

			{/* a block for each category */}
			{groupedComponents.map((group, index) => (
				<div className="flex flex-col gap-4 w-full" key={index}>
					<div className="flex justify-between">
						<div className="text-2xl font-bold">
							{group.componentType.type_name}
						</div>

						<div className="flex gap-2">
							<Button
								onClick={() =>
									openComponentModal(undefined, group.componentType)
								}
								className="bg-zirple-200 text-white p-3 rounded-md hover:shadow-md hover:bg-zirple-300 transition"
							>
								<Plus strokeWidth={3} />
							</Button>
						</div>
					</div>

					{/* wrapper that contains all items in a category */}
					<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
						{group.components.map((component) => (
							// the button card for each item
							<Button
								onClick={() => openComponentModal(component.id)}
								className="flex items-center align-middle bg-gray-100 transition hover:bg-gray-200 flex-col gap-2 p-8 py-4 lg:py-8 rounded-lg shadow-lg"
								key={component.id}
							>
								<div className="text-xl font-bold capitalize text-ellipsis line-clamp-2 lg:line-clamp-1">
									{component.name}
								</div>
							</Button>
						))}
					</div>
				</div>
			))}
		</div>
	);
}
