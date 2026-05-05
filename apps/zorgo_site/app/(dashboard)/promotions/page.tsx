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

	// personal marketer

	const personalMarketerEnabled = PromotionStore(
		(state) => state.personalMarketerEnabled,
	);
	const setPersonalMarketerEnabled = PromotionStore(
		(state) => state.setPersonalMarketerEnabled,
	);

	const messages = PromotionStore((state) => state.recentOutboundMessages);

	// pagination ui for messages
	const messagesPerPage = 5;
	const [page, setPage] = useState(0);

	const shownMessages = messages.slice(
		page * messagesPerPage,
		page * messagesPerPage + messagesPerPage,
	);

	const atStart = page === 0;
	const atEnd = page * messagesPerPage + messagesPerPage >= messages.length;

	return (
		<div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="flex flex-col gap-2">
					<div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
						<Star className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
						Manage Promotions
					</div>
					<div className="text-white/60">
						Create promotions, schedule discounts, and configure Personal
						Marketer.
					</div>
				</div>

				{/* right side buttons & dropdown */}
				<div className="flex flex-col sm:flex-row gap-3 sm:items-center">
					{/* active or inactive dropdown */}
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

					{/* new promotion */}
					<Button
						onClick={() => openPromotionModal()}
						className="flex justify-center items-center gap-2 rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90">
						<Plus strokeWidth={3} className="h-5 w-5" />
						<div>Add Promotion</div>
					</Button>
				</div>
			</div>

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

			{/* personal marketer */}
			<div className="flex flex-col gap-6">
				<div className="flex justify-between items-start lg:items-center flex-col lg:flex-row gap-6">
					<div className="max-w-3xl">
						<p className="text-3xl sm:text-4xl font-semibold tracking-tight mb-2">
							Personal Marketer
						</p>
						<p className="text-white/60">
							Automatically send text messages to your customers about your best
							deals. Flip the switch and we’ll start sending messages in the
							background.
						</p>
					</div>

					<div className="flex items-center gap-4">
						{personalMarketerEnabled && (
							<Button
								onClick={openBlastModal}
								className="flex items-center gap-2 rounded-full border border-faintWhite bg-primaryBg px-5 py-3 font-semibold shadow-lg hover:border-white/70 transition-colors">
								<Megaphone strokeWidth={2} className="h-5 w-5" />
								<span>Send Blast</span>
							</Button>
						)}
						<SwitchButton
							state={personalMarketerEnabled}
							toggle={setPersonalMarketerEnabled}
						/>
					</div>
				</div>

				{personalMarketerEnabled && (
					<div className="rounded-2xl border border-faintWhite bg-darkerBg/40 p-6 sm:p-8 flex flex-col gap-10">
						{/* temporarily removed statstic reports
			<div>
				<p className="text-fontColor text-2xl font-semibold">Statistic Reports</p>
				<p className="text-fontColor text-xl opacity-75">See the impact our marketing has made on your business.<br/>Changes may take up to a few days to show.</p>
				
				<div className="flex gap-20 mt-8">
					<div>
						<p className="text-fontColor text-5xl font-bold">{messagesSent}</p>
						<p className="text-fontColor text-xl opacity-75">Messages Sent</p>
					</div>

					<div>
						<p className="text-fontColor text-5xl font-bold">{conversionRate}%</p>
						<p className="text-fontColor text-xl opacity-75">Conversion Rate</p>
					</div>

					<div>
						<p className="text-fontColor text-5xl font-bold">${revenue.toFixed(2)}</p>
						<p className="text-fontColor text-xl opacity-75">Revenue Generated</p>
					</div>
				</div>
			
			</div>

			<div className="bg-fontColor opacity-30 h-[2px] my-5"></div>*/}

						<div className="border-t border-white/10 pt-8">
							<p className="text-xl sm:text-2xl font-semibold">
								Recently Sent Messages
							</p>
							<p className="text-white/60">
								See the last messages that we automatically sent.
							</p>

							{messages.length > 0 ? (
								<>
									<div className="mt-6 grid gap-4">
										{shownMessages.map((message, index) => (
											<div key={index} className="grid gap-2">
												<div className="bg-lighterBg p-5 sm:p-6 rounded-2xl border border-white/10 max-w-3xl">
													<p className="text-white">
														{message.rendered_text ?? "(no message body)"}
													</p>
												</div>
												<p className="text-white/60 text-sm">
													{message.sent_at
														? `Sent ${formatRelative(
																new Date(message.sent_at),
																new Date(),
															)}`
														: `Status: ${message.status}`}
												</p>
											</div>
										))}
									</div>

									<div className="mt-6 inline-flex items-center gap-3 rounded-2xl border border-white/10 bg-primaryBg/60 p-3">
										<button
											onClick={() => !atStart && setPage(page - 1)}
											className={twMerge(
												"px-3 py-2 rounded-xl text-white/80 hover:bg-white/10 transition-colors",
												atStart &&
													"opacity-40 cursor-not-allowed hover:bg-transparent",
											)}
											disabled={atStart}>
											Prev
										</button>
										<p className="font-semibold text-white/80 px-2">
											{page * messagesPerPage + 1} -{" "}
											{Math.min(
												page * messagesPerPage + messagesPerPage,
												messages.length,
											)}{" "}
											of {messages.length}
										</p>

										<button
											onClick={() => !atEnd && setPage(page + 1)}
											className={twMerge(
												"px-3 py-2 rounded-xl text-white/80 hover:bg-white/10 transition-colors",
												atEnd &&
													"opacity-40 cursor-not-allowed hover:bg-transparent",
											)}
											disabled={atEnd}>
											Next
										</button>
									</div>
								</>
							) : (
								<p className="text-white/50 mt-6 font-semibold">
									No messages have been sent recently. Sometimes it takes a few
									days.
								</p>
							)}
						</div>
					</div>
				)}
			</div>
		</div>
	);
}

const SwitchButton = ({ state, toggle }: { state: boolean; toggle: any }) => {
	return (
		<div>
			<div
				className="h-14 w-28 bg-lighterBg/60 rounded-3xl p-1 overflow-visible cursor-pointer border border-white/10 hover:border-faintWhite transition-colors"
				onClick={() => toggle(!state)}>
				<div
					className={twMerge(
						"h-12 w-12 rounded-3xl flex justify-center items-center shadow-xl transition-all",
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
			<p className="text-white/60 text-center text-sm mt-2">
				{state ? "Active" : "Inactive"}
			</p>
		</div>
	);
};
