"use client";

import { useState, useEffect, useMemo } from "react";
import {
	AuthStore,
	Category,
	LocationStore,
	MenuItem,
	MenuStore,
	useModalStore,
} from "@zorgo";
import { Button } from "@headlessui/react";
import { Pencil, Plus } from "lucide-react";

export default function MenuPage() {
	// ensures user is loggin in
	const user = AuthStore((state) => state.user);
	const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);

	const setUser = LocationStore((state) => state.setUser);
	const franchiseId = user ? setUser(user) : null;

	// get items & categories from menu store
	const items = MenuStore((state) => state.items);
	const categories = MenuStore((state) => state.categories);

	// filter & link items to categories
	const [searchQuery, setSearchQuery] = useState("");

	// ======== Modal Opener Helper Functions ======== //
	const openModal = useModalStore((state) => state.openModal);

	function editItemModal(item: MenuItem, category: Category) {
		openModal({
			type: "ITEM_MODAL",
			props: { item, category },
		});
	}

	function newItemModal(category: Category) {
		openModal({
			type: "ITEM_MODAL",
			props: { category },
		});
	}

	function editCategoryModal(category: Category) {
		openModal({
			type: "CATEGORY_MODAL",
			props: { category },
		});
	}

	function newCategoryModal() {
		openModal({
			type: "CATEGORY_MODAL",
			props: { category: null },
		});
	}

	const categorizedItems = useMemo(
		() =>
			categories
				.map((c) => {
					return {
						category: c,
						items: items.filter(
							(i) =>
								i.category_id === c.category_id &&
								i.name.toLowerCase().includes(searchQuery.toLowerCase())
						),
					};
				})
				.filter((group) => group.items.length > 0),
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
			<div className="flex justify-between">
				<div className="text-4xl font-black">Manage Menu</div>
				<Button
					onClick={newCategoryModal}
					className="flex gap-2 bg-zirple-200 text-white p-3 rounded-lg shadow-md hover:bg-zirple-300 transition"
				>
					<Plus strokeWidth={4} />
					<div className="">Add Category</div>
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
								onClick={() => newItemModal(group.category)}
								className="bg-zirple-200 text-white p-3 rounded-lg shadow-md hover:bg-zirple-300 transition"
							>
								<Plus strokeWidth={4} />
							</Button>

							<Button
								onClick={() => editCategoryModal(group.category)}
								className="bg-zirple-200 text-white p-3 rounded-lg shadow-md hover:bg-zirple-300 transition"
							>
								<Pencil strokeWidth={3} />
							</Button>
						</div>
					</div>

					{/* wrapper that contains all items in a category */}
					<div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
						{group.items.map((item) => (
							// the button card for each item
							<Button
								onClick={() => editItemModal(item, group.category)}
								className=" bg-gray-100 transition hover:bg-gray-200 flex flex-col gap-2 p-8 rounded-lg shadow-lg"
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
