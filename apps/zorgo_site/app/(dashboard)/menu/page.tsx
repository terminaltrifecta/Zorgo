"use client";

import { useState, useEffect, useMemo } from "react";
import {
	AuthStore,
	ComponentIngredientStore,
	LocationStore,
	MenuStore,
} from "@zorgo";
import { Button } from "@headlessui/react";
import { Pencil, Plus } from "lucide-react";
import { openCategoryModal, openItemModal } from "@/components/ModalMounter";

export default function MenuPage() {
	// ensures user is logged in
	const user = AuthStore((state) => state.user);
	const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
	const franchiseId = LocationStore((state) => state.franchiseId);

	// get items & categories from menu store
	const items = MenuStore((state) => state.items);
	const categories = MenuStore((state) => state.categories).filter(
		(c) => c.name?.trim().toLowerCase() !== "catering"
	);

	// filter & link items to categories
	const [searchQuery, setSearchQuery] = useState("");

	useEffect(() => {
		if (!franchiseId) return;
		// #region agent log (debug-session)
		fetch("http://127.0.0.1:7242/ingest/b1e4efb9-6dfb-45b4-ba47-7002b16a06b5", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				sessionId: "debug-session",
				runId: "pre-fix",
				hypothesisId: "H3",
				location: "menu/page.tsx:useEffect(franchiseId)",
				message: "MenuPage observed franchiseId and is starting MenuStore",
				data: {
					locationFranchiseId: franchiseId ?? null,
					menuStoreFranchiseIdBefore: MenuStore.getState().franchiseId ?? null,
				},
				timestamp: Date.now(),
			}),
		}).catch(() => {});
		// #endregion

		MenuStore.getState().setFranchiseId(franchiseId);
		MenuStore.getState().start();
		ComponentIngredientStore.getState().start();
	}, [franchiseId]);

	const categorizedItems = useMemo(
		() =>
			categories.map((c) => {
				return {
					category: c,
					items: items.filter(
						(i) =>
							i.category_id === c.category_id &&
							i.name.toLowerCase().includes(searchQuery.toLowerCase())
					),
				};
			}),
		[categories, items, searchQuery]
	);

	if (!user) {
		return (
			<div className="min-h-screen flex items-center justify-center">
				<p className="text-muted-foreground">
					Please log in to manage your menu.
				</p>
				<Button
					onClick={() => signInWithGoogle()}
					className="p-4 bg-zirple-200 text-white rounded-lg hover:bg-zirple-300"
				>
					Log in
				</Button>
			</div>
		);
	}

	return (
		<div className="w-full h-full min-h-screen p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="text-4xl font-black">Manage Menu</div>
				<Button
					onClick={() => openCategoryModal()}
					className="flex gap-2 bg-zirple-200 text-white p-3 rounded-md shadow-md hover:bg-zirple-300 transition"
				>
					<Plus strokeWidth={3} />
					<div className="">New Category</div>
				</Button>
			</div>

			{/* a block for each category */}
			{categorizedItems.map((group) => (
				<div
					className="flex flex-col gap-4 w-full"
					key={group.category.category_id}
				>
					<div className="flex justify-between">
						<div className="text-2xl font-bold">{group.category.name}</div>

						<div className="flex gap-2">
							<Button
								onClick={() => openItemModal(undefined, group.category.category_id)}
								className="text-zirple-200 p-3 rounded-md hover:shadow-md hover:text-white hover:bg-zirple-300 transition"
							>
								<Plus strokeWidth={3} />
							</Button>

							<Button
								onClick={() => openCategoryModal(group.category.category_id)}
								className="text-zirple-200 p-3 rounded-md hover:shadow-md hover:text-white hover:bg-zirple-300 transition"
							>
								<Pencil strokeWidth={3} />
							</Button>
						</div>
					</div>

					{/* wrapper that contains all items in a category */}
					<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
						{group.items.map((item) => (
							// the button card for each item
							<Button
								onClick={() => openItemModal(item.base_item_id, group.category.category_id)}
								className="flex items-center align-middle bg-gray-100 transition hover:bg-gray-200 flex-col gap-2 p-8 py-4 lg:py-8 rounded-lg shadow-lg"
								key={item.base_item_id}
							>
								<div className="text-xl font-bold capitalize text-ellipsis line-clamp-2 lg:line-clamp-1">
									{item.name}
								</div>
								<div className="">{`${item.variants.length} variants`}</div>
							</Button>
						))}
					</div>
				</div>
			))}
		</div>
	);
}
