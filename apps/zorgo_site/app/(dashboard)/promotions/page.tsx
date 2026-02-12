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
import Image from 'next/image';

export default function MenuPage() {
	const franchiseId = LocationStore((state) => state.franchiseId);

	const [selectedStatus, setSelectedStatus] = useState<string>("All");
	const allPromotions = PromotionStore((state) => state.promotions);
	const [promotions, setPromotions] = useState<Promotion[]>(allPromotions); // promotions filtered by status

	const getPromotions = PromotionStore((state) => state.getPromotions);

	const [personalMarketerActive, setPersonalMarketerActive] = useState(false);

	useEffect(() => {
		if (!franchiseId) return; // wait until auth has loaded franchiseId
		getPromotions(selectedStatus).then(setPromotions);
	}, [selectedStatus, franchiseId, allPromotions, getPromotions]);


	// customer group selections
	const customerGroups = [
		{"name":"Biggest Payers", "white-icon":"/dollar-white.png", "black-icon":"/dollar-black.png"},
		{"name":"Frequent Buyers", "white-icon":"/clock-white.png", "black-icon":"/clock-black.png"},
		{"name":"Inactive Customers", "white-icon":"/sleep-white.png", "black-icon":"/sleep-black.png"},
		{"name":"All Customers", "white-icon":"/people-white.png", "black-icon":"/people-black.png"},
	];
	const [selectedGroup, setSelectedGroup] = useState(0);

	// stats report dummy data
	const messagesSent = 503;
	const conversionRate = 25;
	const revenue = 502.45;

	// messages dummy data
	const messages = [];
	for(let i = 0; i < 100; i++){
		const cur = {
			"text":`This is message ${i+1}. Blah blah blah blah blah blah blah blah blah blah blah blah blah blah blah blah blah blah blah blah`,
			"timestamp":"2/1/2026 8:25 AM",
			"reach":150
		}
		messages.push(cur);
	}

	// pagination ui for messages
	const messagesPerPage = 5;
	const [page,setPage] = useState(0);

	const shownMessages = [];
	for(let i = 0; i < messagesPerPage; i++){
		let curMessage = messagesPerPage * page + i;
		if(curMessage == messages.length) break;
		shownMessages.push(messages[curMessage]);
	}

	const atStart = page == 0;
	const atEnd = page * messagesPerPage + messagesPerPage >= messages.length;

	return (
		<div className="w-full h-full min-h-screen p-4 sm:p-6 lg:p-8 flex flex-col gap-8">
			<div className="flex justify-between flex-col lg:flex-row gap-4">
				<div className="text-4xl text-fontColor font-bold">Manage Promotions</div>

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
							className="focus:outline-none transition bg-fontColor text-white rounded-2xl shadow-lg mt-2 overflow-hidden"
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
						className="flex gap-4 bg-zirple-200 text-white items-center p-3 px-4 rounded-2xl shadow-md hover:bg-zirple-300 transition"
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


			{/* personal marketer */}
			<div className="flex justify-between items-center mt-20">

				<div className="w-[800px] max-w-[80%]">
					<p className="text-4xl text-fontColor font-bold mb-4">Personal Marketer</p>
					<p className="text-xl text-fontColor opacity-75">Automatically send text messages to your customers about your best deals. 
						Just flip the switch and we’ll start sending messages in the background. </p>
				</div>

				<SwitchButton state={personalMarketerActive} toggle={setPersonalMarketerActive}/>
			</div>

			{ personalMarketerActive && (<>
			<div className="bg-fontColor opacity-30 h-[2px] my-5"></div>

			<div>
				<p className="text-fontColor text-2xl font-semibold">Customer Groups</p>
				<p className="text-fontColor text-xl opacity-75">Select who you want these messages to target.</p>

				<div className="flex gap-4 mt-8 max-w-[75%] w-[1000px]">
					{customerGroups.map((group,index) => (

						<button
							onClick={() => setSelectedGroup(index)}
							className={"flex-1 rounded-2xl p-4 flex items-center justify-center gap-4 " + (index==selectedGroup?"bg-zirple-200 shadow-xl":"bg-secondaryBg")}
						>
							<Image
								src={index==selectedGroup?group["white-icon"]:group["black-icon"]}
								height={500}
								width={500}
								className={"w-12 h-12 " + (index==selectedGroup?"":"opacity-75")}
								alt=""
							/>
							<p 
								className={"text-xl font-semibold text-left " + (index == selectedGroup?"text-white":"text-fontColor opacity-75")}
							>
								{group["name"]}
							</p>
						</button>

					))}
				</div>
			</div>

			<div className="bg-fontColor opacity-30 h-[2px] my-5"></div>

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

			<div className="bg-fontColor opacity-30 h-[2px] my-5"></div>

			<div>
				<p className="text-fontColor text-2xl font-semibold">Recently Sent Messages</p>
				<p className="text-fontColor text-xl opacity-75">See the last messages that we automatically sent.</p>

				<div>{shownMessages.map((message,index)=> (
					<>
						<div
							key={index}
							className="bg-secondaryBg p-6 rounded-r-2xl rounded-t-2xl w-[80%] max-w-[800px] mt-10"
						>
							<p className="text-xl text-fontColor">{message["text"]}</p>
						</div>
						<p className="text-fontColor opacity-75">Sent: {message["timestamp"]}</p>
						<p className="text-fontColor opacity-75">Reach: {message["reach"]} customers</p>
					</>
				))}</div>

				<div className="flex p-4 w-fit rounded-2xl border-2 mt-10">

					<button
						onClick={(!atStart?()=>setPage(page-1):()=>{})}
						className={"text-fontColor " + (atStart?"opacity-50":"")}
					>Prev
					</button>
					<p className="font-semibold text-fontColor border-2 border-[rgba(75,75,100,0.30)] px-6 mx-3 border-y-0">
						{page*messagesPerPage + 1} - {Math.min(page*messagesPerPage + messagesPerPage,messages.length)} of {messages.length} messages
					</p>

					<button
						onClick={(!atEnd?()=>setPage(page+1):()=>{})}
						className={"text-fontColor " + (atEnd?"opacity-50":"")}
					>Next
					</button>

				</div>
			</div>
			</>)}


		</div>
	);
}


const SwitchButton = ({ state, toggle }: { state: boolean, toggle:any }) => {
	return (
		<div>
		<div 
			className="h-20 w-36 bg-secondaryBg rounded-3xl overflow-visible cursor-pointer"
			onClick={() => toggle(!state)}
		>
			<div
				className={"h-20 w-20 rounded-3xl flex justify-center items-center shadow-xl " + (state?"bg-zirple-200 ml-auto":"bg-fontColor opacity-50")}
			>
				{state?
				<Image src="/thumbs-up.png" width={300} height={300} className="w-[40px] h-[40px]" alt="thumbs up"/>:
				<p className="text-white font-semibold text-lg">OFF</p>}
			</div>
		</div>
		<p className="text-fontColor opacity-75 text-center text-xl mt-2">{state?"Active":"Inactive"}</p>
		</div>
	)
}