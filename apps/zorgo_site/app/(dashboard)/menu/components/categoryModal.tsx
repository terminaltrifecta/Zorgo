"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { Button, Input } from "@headlessui/react";
import type { Category } from "@zorgo";
import { MenuStore, useModalStore } from "@zorgo";
import { Edit, PlusIcon } from "lucide-react";
import { RuleButton } from "./RuleButton";
import { openItemModal, openRuleModal } from "@/components/ModalMounter";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";

export function CategoryModal({ category }: { category: Category | null }) {
	const setConfig = useModalStore((state) => state.setConfig);
	const close = useModalStore((state) => state.close);

	const [workingCategory, setWorkingCategory] = useState<Category>(() => {
		if (category) return { ...category };
		return {
			category_id: 0, // undefind for now
			name: "",
			rules: [],
		};
	});

	const isValid = useMemo(() => {
		return workingCategory.name.length > 0; // add validation
	}, [workingCategory.name]);

	const rules = MenuStore((state) => state.rules).filter(
		(rule) => rule.category_id === workingCategory.category_id
	);

	const items = MenuStore((state) => state.items).filter(
		(item) => item.category_id === workingCategory.category_id
	);

	const handleSave = useCallback(() => {
		if (category) {
			// editing an existing one
			MenuManagementStore.getState().updateCategory(workingCategory);
		} else {
			// creating a new one
			MenuManagementStore.getState().createCategory(workingCategory.name);
		}

		close();
	}, [workingCategory, workingCategory.name]);

	// Update modal config
	useEffect(() => {
		setConfig({
			title: "Customize Category",
			description: "Customize the details of this category.",
			action: {
				label: "Save and Exit",
				onClick: handleSave,
				disabled: !isValid,
			},
			onDelete: category
				? () => {
						MenuManagementStore.getState().deleteCategory(category.category_id);
					}
				: undefined, // if they are creating a new category, don't show the delete button
		});
	}, [isValid, handleSave]);

	return (
		<div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
			<div className="font-bold text-xl">Category Info</div>

			<div className="flex gap-4 w-full">
				<div className="grid gap-2 w-full">
					<div className="text-gray-600">Item Name</div>
					<Input
						placeholder="Enter Category Name"
						onChange={(e) =>
							setWorkingCategory({ ...workingCategory, name: e.target.value })
						}
						defaultValue={workingCategory.name}
						type="text"
						className="w-full rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
					/>
				</div>
			</div>

			{/* do not render this section if they are creating a new category */}

			{/* Items Relating To Category */}
			{category && (
				<div className="grid gap-4">
					<div className="flex justify-between items-center">
						<h2 className="font-bold text-xl">Items</h2>
						<Button
							onClick={() => openItemModal(undefined, workingCategory)}
							className="flex justify-between gap-4 p-2 px-4 bg-zirple-200 hover:bg-zirple-300 transition rounded-xl"
						>
							<PlusIcon className="text-white" />
						</Button>
					</div>

					{items.length === 0 && (
						<p className="text-gray-600">
							You currently don't have any items in this category. Create an
							item to get started!
						</p>
					)}

					{items.length > 0 && (
						<div className="grid gap-4">
							{items.map((item) => (
								<Button
									key={item.base_item_id}
									className="gap-2 transform rounded-xl w-full bg-gray-100 hover:bg-gray-200 transition shadow-md p-4 pr-10 md:pr-4 flex justify-between items-center"
									onClick={() => {
										openItemModal(item, workingCategory); //takes you to edit this item
									}}
								>
									<div className="grid text-left">
										<h3 className="font-bold">{item.name}</h3>
										<h4 className="text-gray-600">
											{item.variants.length} variant {item.variants.length > 1 && "s"}
										</h4>
									</div>
									<h4 className="text-gray-600">
										{item.variants[0] &&
											`From $${item.variants[0]?.price / 100}`}
									</h4>
								</Button>
							))}
						</div>
					)}
				</div>
			)}

			{/* Rules (Modifications) Section */}
			{category && (
				<div className="grid gap-4">
					<div className="flex justify-between items-center">
						<h2 className="font-bold text-xl">Modifications</h2>
						<Button
							onClick={() => openRuleModal()}
							className="flex justify-between gap-4 p-2 px-4 bg-zirple-200 hover:bg-zirple-300 transition rounded-xl"
						>
							<PlusIcon className="text-white" />
						</Button>
					</div>

					{/* Empty State */}
					{rules.length === 0 && (
						<div className="grid gap-2">
							<p className="text-gray-600">
								You currently don't have any modifications for this item or
								category.
							</p>
						</div>
					)}

					{/* Rules */}
					{rules && (
						<div className="grid gap-4">
							{rules.map((rule) => (
								<RuleButton
									key={rule.rule_id}
									rule={rule}
									categoryName={workingCategory.name}
									onClick={openRuleModal}
									isItemRule={true}
								/>
							))}
						</div>
					)}
				</div>
			)}
		</div>
	);
}
