"use client";

import { useState, useEffect } from "react";
import {
	AuthStore,
	Category,
	LocationStore,
	MenuItem as MenuItemType,
	MenuStore,
	Promotion,
	PromotionStore,
	useModalStore,
} from "@zorgo";
import {
	Button,
	Menu,
	MenuButton,
	MenuItem,
	MenuItems,
} from "@headlessui/react";
import { ChevronDown, EllipsisVertical, Pencil, Plus } from "lucide-react";
import { openPromotionModal } from "@/components/ModalMounter";
import PromotionCard from "./components/PromotionCard";

export default function MenuPage() {
	const franchiseId = LocationStore((state) => state.franchiseId);

	const [selectedStatus, setSelectedStatus] = useState<string>("All");
	const allPromotions = PromotionStore((state) => state.promotions);
	const [promotions, setPromotions] = useState<Promotion[]>(allPromotions); // promotions filtered by status

	const getPromotions = PromotionStore((state) => state.getPromotions);

	useEffect(() => {
		if (!franchiseId) return; // wait until auth has loaded franchiseId
		getPromotions(selectedStatus).then(setPromotions);
	}, [selectedStatus, franchiseId, allPromotions, getPromotions]);

	return (
		<div className="w-full h-full min-h-screen p-4 sm:p-6 lg:p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="text-3xl sm:text-4xl font-black">Manage Promotions</div>

				{/* right side buttons & dropdown */}
				<div className="flex gap-2 flex-wrap">
					{/* active or inactive dropdown */}
					<Menu>
						<MenuButton className="flex gap-4 justify-center items-center bg-fontColor text-white p-3 w-full sm:w-32 rounded-md shadow-md hover:opacity-90 transition">
							<ChevronDown
								strokeWidth={2}
								className="data-active:rotate-180 transition"
							/>
							<div className="px-1">{selectedStatus}</div>
						</MenuButton>
						<MenuItems
							anchor="bottom"
							transition
							className="focus:outline-none transition bg-fontColor text-white rounded-lg shadow-lg mt-2 overflow-hidden w-56 max-w-[calc(100vw-2rem)] sm:w-32"
						>
							{["All", "Active", "Inactive", "Past"].map((option) => (
								<MenuItem key={option}>
									<button
										onClick={() => setSelectedStatus(option)}
										className="w-full text-left px-4 py-2 data-[focus]:bg-white data-[focus]:text-fontColor transition"
									>
										{option}
									</button>
								</MenuItem>
							))}
						</MenuItems>
					</Menu>

					{/* new promotion */}
					<Button
						onClick={() => openPromotionModal()}
						className="flex gap-4 bg-zirple-200 text-white items-center p-3 px-4 rounded-md shadow-md hover:bg-zirple-300 transition w-full sm:w-auto justify-center"
					>
						<Plus strokeWidth={2} />
						<div className="px-1">Add Promotion</div>
					</Button>
				</div>
			</div>

			{promotions.length === 0 && (
				<div className="text-fontColor text-2xl">
					No promotions found. Create a promotion to get started.
				</div>
			)}

			{promotions.length > 0 && (
				<div className="grid sm:grid-cols-2 xl:grid-cols-2 gap-4">
					{/* a button for each promotion */}
					{promotions.map((promotion) => (
						<PromotionCard key={promotion.id} promotion={promotion} />
					))}
				</div>
			)}
		</div>
	);
}
