"use client";

import { useState, useEffect, useMemo } from "react";
import { LocationStore, Promotion, PromotionStore } from "@zorgo";
import {
	Button,
	Menu,
	MenuButton,
	MenuItem,
	MenuItems,
} from "@headlessui/react";
import { ChevronDown, Megaphone, Plus, Star } from "lucide-react";
import { openBlastModal, openPromotionModal } from "@/components/ModalMounter";
import PromotionCard from "./components/PromotionCard";
import Image from "next/image";
import { formatRelative } from "date-fns";
import { twMerge } from "tailwind-merge";
import { filterPromotionByStatus } from "@zorgo/universal/utils/priceUtils";

export default function PromotionsPage() {
	const franchiseId = LocationStore((state) => state.franchiseId);

	const [selectedStatus, setSelectedStatus] = useState<string>("All");

	const allPromotions = PromotionStore((state) => state.promotions);

	useEffect(() => {
		if (!franchiseId) return;
		PromotionStore.getState().getPersonalMarketerSettings();
		PromotionStore.getState().getRecentRuns();
		PromotionStore.getState().getRecentOutboundMessages();
	}, [selectedStatus, franchiseId, allPromotions]);

	const filteredPromotions = useMemo(() => {
		return filterPromotionByStatus(allPromotions, selectedStatus);
	}, [allPromotions, selectedStatus]);

	const [tab, setTab] = useState<"promotions" | "personalMarketer">("promotions");


	const personalMarketerEnabled = PromotionStore(
		(state) => state.personalMarketerEnabled,
	);
	const setPersonalMarketerEnabled = PromotionStore(
		(state) => state.setPersonalMarketerEnabled,
	);





	function Header({ pageState }: { pageState: "promotions" | "personalMarketer" }) {
		const headerContent: Record<"promotions" | "personalMarketer", { title: string; description: string }> = {
			promotions: {
				title: "Manage Promotions",
				description: "Create promotions, schedule discounts, and configure Personal Marketer.",
			},
			personalMarketer: {
				title: "Personal Marketer",
				description: "Personal Marketer Text",
			},
		};


		return (


			<div className="flex justify-between flex-col  gap-4">
				<div className="flex flex-col gap-2">
					<div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
						<Star className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />


						<div className="flex w-full items-center justify-between">
							<div>
								{headerContent[pageState].title}

							</div>

							<div className="text-right text-md text-white/40
							hover:text-white cursor-pointer
							select-none
							"
								onClick={() => setTab(pageState === "promotions" ? "personalMarketer" : "promotions")}
							>
								{headerContent[pageState === "promotions" ? "personalMarketer" : "promotions"].title} &rarr;
							</div>

						</div>

					</div>
					<div className="text-white/60">
						{headerContent[pageState].description}
					</div>
				</div>



				<HeaderButtons>
					{pageState === "promotions" && (
						<>
							<AddPromotionButton />
							<SelectStatus />
						</>
					)}
					{pageState === "personalMarketer" && (
						<>
							<SendBlastButton />
							<ActivatePersonalMarketer />
						</>
					)}
				</HeaderButtons>

			</div>


		)

	}

	// buttons and stuff

	function PromotionCards({ filteredPromotions }: { filteredPromotions: Promotion[] }) {
		return (
			<>
				{filteredPromotions.length === 0 && (
					<div className="rounded-xl border border-faintWhite bg-darkerBg/60 p-5 text-white/60">
						No promotions found. Create a promotion to get started.
					</div>
				)}

				{filteredPromotions.length > 0 && (
					<div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
						{/* a button for each promotion */}
						{filteredPromotions.map((promotion) => (
							<PromotionCard key={promotion.id} promotion={promotion} />
						))}
					</div>
				)}
			</>
		)
	}

	function SelectStatus() {
		return (
			<Menu>
				<MenuButton className="flex gap-2 justify-center items-center rounded-full border border-faintWhite bg-primaryBg px-5 py-3 font-semibold shadow-lg hover:border-white/70 transition-colors">
					<div className="px-1">{selectedStatus}</div>
					<ChevronDown strokeWidth={2.5} className="h-5 w-5" />
				</MenuButton>
				<MenuItems
					anchor="bottom"
					transition
					className="focus:outline-none transition bg-primaryBg text-white rounded-xl border-2 border-faintWhite shadow-xl mt-2 overflow-hidden">
					{["All", "Active", "Inactive", "Past"].map((option) => (
						<MenuItem key={option}>
							<button
								onClick={() => setSelectedStatus(option)}
								className="w-full text-left px-4 py-3 data-[focus]:bg-lighterBg data-[focus]:text-white transition-colors">
								{option}
							</button>
						</MenuItem>
					))}
				</MenuItems>
			</Menu>
		)
	}

	function AddPromotionButton() {
		return (
			<Button
				onClick={() => openPromotionModal()}
				className="flex justify-center items-center gap-2 rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90">
				<Plus strokeWidth={3} className="h-5 w-5" />
				<div>Add Promotion</div>
			</Button>
		)
	}

	function HeaderButtons({ children }: { children: React.ReactNode }) {
		return (
			<div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-end w-full">
				{children}
			</div>
		)
	}

	function SendBlastButton() {
		return (
			<Button
				onClick={openBlastModal}
				className="flex items-center gap-2 rounded-full border border-faintWhite bg-primaryBg px-5 py-3 font-semibold shadow-lg hover:border-white/70 transition-colors">
				<Megaphone strokeWidth={2} className="h-5 w-5" />
				<span>Send Blast</span>
			</Button>
		)
	}

	function ActivatePersonalMarketer() {
		return (
			<SwitchButton
				state={personalMarketerEnabled}
				toggle={setPersonalMarketerEnabled}
			/>
		)
	}

	const SwitchButton = ({ state, toggle }: { state: boolean; toggle: any }) => {
		return (
			<div className="flex items-center gap-3">
				<div
					className="h-12 w-24 bg-lighterBg/60 rounded-3xl p-1 overflow-visible cursor-pointer border border-white/10 hover:border-faintWhite transition-colors"
					onClick={() => toggle(!state)}>
					<div
						className={twMerge(
							"h-10 w-10 rounded-3xl flex justify-center items-center shadow-xl transition-all",
							state ? "bg-white ml-auto" : "bg-white/10",
						)}>
						{state ? (
							<Image
								src="/thumbs-up.png"
								width={300}
								height={300}
								className="w-8 h-8"
								alt="thumbs up"
							/>
						) : (
							<p className="text-white/80 font-semibold text-sm">OFF</p>
						)}
					</div>
				</div>

			</div>
		);
	};


	// page states
	function PersonalMarketerTab() {
		return (
			<>
				<Header pageState="personalMarketer" />

			</>
		)
	}

	function PromotionsTab() {
		return (
			<>
				<Header pageState="promotions" />
				<PromotionCards filteredPromotions={filteredPromotions} />

			</>
		)
	}


	return (
		<div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
			{tab === "promotions" && (
				<PromotionsTab />
			)}
			{tab === "personalMarketer" && (
				<PersonalMarketerTab />
			)}
		</div>
	);
}

