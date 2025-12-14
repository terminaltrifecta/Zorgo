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
import { formatDate, formatRelative, parse } from "date-fns";
import { renderDiscount } from "./utilts";

export default function MenuPage() {
	const franchiseId = AuthStore((state) => state.franchiseId);

	const [selectedStatus, setSelectedStatus] = useState<string>("Active");
	const promotions = PromotionStore((state) => state.promotions);
	const getPromotions = PromotionStore((state) => state.getPromotions);

	useEffect(() => {
		if (!franchiseId) return; // wait until auth has loaded franchiseId
		getPromotions(selectedStatus);
	}, [selectedStatus, franchiseId]);

	return (
		<div className="w-full h-full min-h-screen p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="text-4xl font-black">Manage Promotions</div>

				{/* right side buttons & dropdown */}
				<div className="flex gap-2">
					{/* active or inactive dropdown */}
					<Menu>
						<MenuButton className="flex gap-4 justify-center bg-fontColor text-white p-3 w-32 rounded-lg shadow-md hover:opacity-90 transition">
							<ChevronDown
								strokeWidth={2}
								className="data-active:rotate-180 transition"
							/>
							<div className="px-1">{selectedStatus}</div>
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
						className="flex gap-4 bg-zirple-200 text-white p-3 px-4 rounded-lg shadow-md hover:bg-zirple-300 transition"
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
				<div className="grid lg:grid-cols-2 gap-4">
					{/* a button for each promotion */}
					{promotions.map((promotion) => (
						<Button
							className="bg-gray-100 hover:bg-gray-200 transition rounded-xl p-4 flex justify-between align-center"
							key={promotion.id}
							onClick={() => openPromotionModal(promotion.id)}
						>
							{/* left side */}
							<div className="flex flex-col gap-2 text-left align-middle">
								<div className="flex flex-row gap-8">
									<div className="text-2xl font-bold text-fontColor">
										{promotion.name}
									</div>

									{/* promo code */}
									{promotion.promo_code && (
										<div className="text-lg text-fontColor items-center flex">
											{promotion.promo_code}
										</div>
									)}
								</div>

								{/* description */}
								{promotion.description && (
									<div className="text-fontColor">{promotion.description}</div>
								)}

								{/* start date and end date */}
								{promotion.start_date && promotion.end_date && (
									<div className="text-fontColor">
										{"From "}
										<strong>
											{formatRelative(promotion.start_date, new Date())}
										</strong>{" "}
										{" until "}
										<strong>
											{formatRelative(promotion.end_date, new Date())}
										</strong>
										{"."}
									</div>
								)}

								{/* shows the times */}
								<div className="flex gap-8 flex-row">
									{promotion.schedule_details_json.start_time && (
										<div className="text-fontColor">
											{"Starts at " + formatDate(
												parse(
													promotion.schedule_details_json.start_time,
													"HH:mm",
													new Date()
												),
												"h:mm a"
											)}
										</div>
									)}
									{promotion.schedule_details_json.end_time && (
										<div className="text-fontColor">
											
											{"Ends at " + formatDate(
												parse(
													promotion.schedule_details_json.end_time,
													"HH:mm",
													new Date()
												),
												"h:mm a"
											)}
										</div>
									)}
								</div>
							</div>

							{/* right side (Discount & condition) */}
							<div className="flex flex-col gap-2 items-end">
								<div className="text-fontColor font-bold text-2xl">
									{renderDiscount(promotion)}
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
