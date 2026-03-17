"use client";

import { useState, useEffect, Fragment } from "react";
import {
	AuthStore,
	Category,
	LocationStore,
	MenuItem as MenuItemType,
	MenuStore,
	Promotion,
	PromotionStore,
	TargetGroup,
	useModalStore,
	SentMessageLog,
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
import Image from "next/image";
import { format, formatRelative } from "date-fns";

export default function MenuPage() {
	const franchiseId = LocationStore((state) => state.franchiseId);

	const [selectedStatus, setSelectedStatus] = useState<string>("All");
	const allPromotions = PromotionStore((state) => state.promotions);
	const [promotions, setPromotions] = useState<Promotion[]>(allPromotions); // promotions filtered by status

	const getPromotions = PromotionStore((state) => state.getPromotions);

	useEffect(() => {
		if (!franchiseId) return; // wait until auth has loaded franchiseId
		getPromotions(selectedStatus).then(setPromotions);
		PromotionStore.getState().getPersonalMarketerSettings();
		PromotionStore.getState().getRecentBlasts();
		const logs = PromotionStore.getState().getRecentMessageLogs();
	}, [selectedStatus, franchiseId, allPromotions, getPromotions]);

	// personal marketer

	const personalMarketerEnabled = PromotionStore(
		(state) => state.personalMarketerEnabled,
	);
	const setPersonalMarketerEnabled = PromotionStore(
		(state) => state.setPersonalMarketerEnabled,
	);

	// customer group selections
	const customerGroups: {
		group: TargetGroup;
		name: string;
		whiteIcon: string;
		blackIcon: string;
	}[] = [
		{
			group: "Regulars",
			name: "Regulars",
			whiteIcon: "/clock-white.png",
			blackIcon: "/clock-black.png",
		},
		{
			group: "BigBuyers",
			name: "Big Buyers",
			whiteIcon: "/dollar-white.png",
			blackIcon: "/dollar-black.png",
		},
		{
			group: "OneHitWonders",
			name: "One Hit Wonders",
			whiteIcon: "/sleep-white.png",
			blackIcon: "/sleep-black.png",
		},
		//{ group: "All", name: "All Customers", whiteIcon: "/people-white.png", blackIcon: "/people-black.png" },
	];

	const personalMarketerGroup = PromotionStore(
		(state) => state.personalMarketerGroup,
	);
	const setPersonalMarketerGroup = PromotionStore(
		(state) => state.setPersonalMarketerGroup,
	);

	// stats report dummy data
	const messagesSent = 503;
	const conversionRate = 25;
	const revenue = 502.45;

	const messages = PromotionStore((state) => state.recentMessageLogs);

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
		<div className="w-full h-full min-h-screen p-4 sm:p-6 lg:p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="text-4xl text-fontColor font-bold">
					Manage Promotions
				</div>

				{/* right side buttons & dropdown */}
				<div className="flex gap-2 flex-wrap">
					{/* active or inactive dropdown */}
					<Menu>
						<MenuButton className="flex gap-4 justify-center items-center bg-fontColor text-white p-3 w-32 rounded-2xl shadow-md hover:opacity-90 transition">
							<ChevronDown
								strokeWidth={2}
								className="data-active:rotate-180 transition"
							/>
							<div className="px-1">{selectedStatus}</div>
						</MenuButton>
						<MenuItems
							anchor="bottom"
							transition
							className="focus:outline-none transition bg-fontColor text-white rounded-2xl shadow-lg mt-2 overflow-hidden">
							{["All", "Active", "Inactive", "Past"].map((option) => (
								<MenuItem key={option}>
									<button
										onClick={() => setSelectedStatus(option)}
										className="w-full text-left px-4 py-2 data-[focus]:bg-white data-[focus]:text-fontColor transition">
										{option}
									</button>
								</MenuItem>
							))}
						</MenuItems>
					</Menu>

					{/* new promotion */}
					<Button
						onClick={() => openPromotionModal()}
						className="flex gap-4 bg-zirple-200 text-white items-center p-3 px-4 rounded-2xl shadow-md hover:bg-zirple-300 transition">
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

			{/* personal marketer */}
			<div className="flex justify-between items-center mt-20">
				<div className="w-[800px] max-w-[80%]">
					<p className="text-4xl text-fontColor font-bold mb-4">
						Personal Marketer
					</p>
					<p className="text-xl text-fontColor opacity-75">
						Automatically send text messages to your customers about your best
						deals. Just flip the switch and we’ll start sending messages in the
						background.{" "}
					</p>
				</div>

				<SwitchButton
					state={personalMarketerEnabled}
					toggle={setPersonalMarketerEnabled}
				/>
			</div>

			{personalMarketerEnabled && (
				<>
					<div className="bg-fontColor opacity-30 h-[2px] my-5"></div>

					<div>
						<p className="text-fontColor text-2xl font-semibold">
							Customer Groups
						</p>
						<p className="text-fontColor text-xl opacity-75">
							Select who you want these messages to target.
						</p>

						<div className="flex gap-4 mt-8">
							{customerGroups.map((group, index) => (
								<button
									key={index}
									onClick={() => setPersonalMarketerGroup(group.group)}
									className={`w-[250px] rounded-2xl p-4 flex items-center justify-center gap-4 ${group.group === personalMarketerGroup ? "bg-zirple-200 shadow-xl" : "bg-secondaryBg"}`}>
									<Image
										src={
											group.group === personalMarketerGroup
												? group.whiteIcon
												: group.blackIcon
										}
										height={500}
										width={500}
										className={`w-12 h-12 ${group.group === personalMarketerGroup ? "" : "opacity-75"}`}
										alt={group.name}
									/>
									<p
										className={`text-xl font-semibold text-left ${group.group === personalMarketerGroup ? "text-white" : "text-fontColor opacity-75"}`}>
										{group.name}
									</p>
								</button>
							))}
						</div>
					</div>

					<div className="bg-fontColor opacity-30 h-[2px] my-5"></div>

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

					<div>
						<p className="text-fontColor text-2xl font-semibold">
							Recently Sent Messages
						</p>
						<p className="text-fontColor text-xl opacity-75">
							See the last messages that we automatically sent.
						</p>

						{messages.length > 0 ? (
							<>
								<div>
									{shownMessages.map((message, index) => (
										<div key={index}>
											<div className="bg-secondaryBg p-6 rounded-r-2xl rounded-t-2xl w-[80%] max-w-[800px] mt-10">
												<p className="text-xl text-fontColor">{message.message}</p>
											</div>
											<p className="text-fontColor opacity-75">
												Sent {formatRelative(new Date(message.sent_at), new Date())}
											</p>
										</div>
									))}
								</div>

								<div className="flex p-4 w-fit rounded-2xl border-2 mt-10">
									<button
										onClick={() => !atStart && setPage(page - 1)}
										className={`text-fontColor ${atStart ? "opacity-50" : ""}`}>
										Prev
									</button>
									<p className="font-semibold text-fontColor border-2 border-[rgba(75,75,100,0.30)] px-6 mx-3 border-y-0">
										{page * messagesPerPage + 1} -{" "}
										{Math.min(
											page * messagesPerPage + messagesPerPage,
											messages.length,
										)}{" "}
										of {messages.length} messages
									</p>

									<button
										onClick={() => !atEnd && setPage(page + 1)}
										className={`text-fontColor ${atEnd ? "opacity-50" : ""}`}>
										Next
									</button>
								</div>
							</>
						) : (
							<p className="text-fontColor text-xl mt-10 font-semibold opacity-50">
								No messages have been sent recently. Sometimes it takes a few
								days.
							</p>
						)}
					</div>
				</>
			)}
		</div>
	);
}

const SwitchButton = ({ state, toggle }: { state: boolean; toggle: any }) => {
	return (
		<div>
			<div
				className="h-20 w-36 bg-secondaryBg rounded-3xl overflow-visible cursor-pointer"
				onClick={() => toggle(!state)}>
				<div
					className={`h-20 w-20 rounded-3xl flex justify-center items-center shadow-xl ${state ? "bg-zirple-200 ml-auto" : "bg-fontColor opacity-50"}`}>
					{state ? (
						<Image
							src="/thumbs-up.png"
							width={300}
							height={300}
							className="w-[40px] h-[40px]"
							alt="thumbs up"
						/>
					) : (
						<p className="text-white font-semibold text-lg">OFF</p>
					)}
				</div>
			</div>
			<p className="text-fontColor opacity-75 text-center text-xl mt-2">
				{state ? "Active" : "Inactive"}
			</p>
		</div>
	);
};
