"use client";

import { useState, useEffect, useMemo } from "react";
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
import { formatDate } from "date-fns";

export default function MenuPage() {
	// ensures user is loggin in
	const getPromotions = PromotionStore((state) => state.getPromotions);

	const [selectedStatus, setSelectedStatus] = useState<string>("Past");
	const [promotions, setPromotions] = useState<Promotion[]>([]);

	useEffect(() => {
		getPromotions(selectedStatus).then((promotions) => {
			setPromotions(promotions);
		});
	}, [selectedStatus]);

	return (
		<div className="w-full h-full min-h-screen p-8 flex flex-col gap-8">
			<div className="flex justify-between">
				<div className="text-4xl font-black">Manage Promotions</div>

				{/* right side buttons & dropdown */}
				<div className="flex gap-2">
					{/* active or inactive dropdown */}
					<Menu>
						<MenuButton className="flex gap-2 bg-fontColor text-white p-3 px-4 w-32 rounded-lg shadow-md hover:opacity-90 transition">
							<ChevronDown
								strokeWidth={3}
								className="data-active:rotate-180 transition"
							/>
							<div>{selectedStatus}</div>
						</MenuButton>
						<MenuItems
							anchor="bottom"
							transition
							className="focus:outline-none transition bg-fontColor text-white rounded-lg shadow-lg mt-2 overflow-hidden"
						>
							{["Active", "Inactive", "Past"].map((option) => (
								<MenuItem key={option}>
									<button
										onClick={() => setSelectedStatus(option)}
										className="block w-full text-left px-4 py-2 data-[focus]:bg-white data-[focus]:text-fontColor transition"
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
						className="flex gap-2 bg-zirple-200 text-white p-3 px-4 rounded-lg shadow-md hover:bg-zirple-300 transition"
					>
						<Plus strokeWidth={4} />
						<div className="">Add Promotion</div>
					</Button>
				</div>
			</div>

			{promotions.length === 0 && (
				<div className="text-fontColor text-2xl">
					No promotions found. Create a promotion to get started.
				</div>
			)}

			{promotions.length > 0 && (
				<div className="grid lg:grid-cols-2 gap-4">
					{/* a button for each promotion */}
					{promotions.map((promotion) => (
						<Button
							className="bg-gray-100 hover:bg-gray-200 transition rounded-xl p-4 flex justify-between align-center"
							key={promotion.id}
							onClick={() => openPromotionModal(promotion.id)}
						>
							{/* left side */}
							<div className="flex flex-col gap-2">
								<div className="text-2xl font-bold">{promotion.name}</div>
								<div className="text-fontColor">{promotion.description}</div>
								<div className="text-fontColor">
									{formatDate(promotion.start_date!, "yyyy-mm-d")} -{" "}
									{formatDate(promotion.end_date!, "yyyy-mm-d")}
								</div>
							</div>

							{/* right side (Discount & condition) */}
							<div className="flex flex-col gap-2 items-end">
								<div className="text-fontColor">
									{promotion.discount_value}%
								</div>
								<div className="text-fontColor">
									{promotion.discount_target_type}
								</div>
							</div>
						</Button>
					))}
				</div>
			)}
		</div>
	);
}
