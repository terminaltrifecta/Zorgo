"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { LocationStore, PromoMessage, Promotion, PromotionStore } from "@zorgo";
import { Star } from "lucide-react";
import { openBlastModal, openPromotionModal } from "@/components/ModalMounter";
import { filterPromotionByStatus } from "@zorgo/universal/utils/priceUtils";
import MessageQueueTimelinePrototype from "./components/Timeline";
import MessageRow from "./components/PersonalMarketer/MessageRow";
import {
	HeaderButtons,
	SendBlastButton,
	ActivatePersonalMarketer,
	AddPromotionButton,
	SelectStatus,
	PromotionCards
} from "./components/InteractiveComponents";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SkipBack, SkipForward, StepBack, StepForward } from "lucide-react";
import Paginator from "@/components/Paginator";


function createSampleMessages(count: number): PromoMessage[] {

	const firstNames = ["andrew", "michael", "gio", "alina", "casey", "hanna"]
	const lastNames = ["hanna", "richard", "mandwee", "drozdov", "donegan", "andrew"]

	let messages = [] as PromoMessage[];
	for (let i = 0; i < count; i++) {
		const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
		const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
		const status = Math.random() < 0.25 ? "ignored" : Math.random() < 0.5 ? "ordered" : Math.random() < 0.75 ? "clicked" : "error";
		const date_sent_at = new Date(Date.now() + Math.random() * 1000 * 60 * 60 * 24 * 30);
		let order_value = 0;

		if (status === "ordered") {
			order_value = Math.floor(Math.random() * 10000);
		}

		messages.push({
			customer_id: i + 1,
			first_name: firstName,
			last_name: lastName,
			message_content: `Hello, how are you?`,
			order_value: order_value,
			status: status,
			date_created_at: new Date(),
			date_sent_at: date_sent_at,
			promo_type: "text",
			strategy_id: 1,
			strategy_name: "test",
		} as unknown as PromoMessage);
	}

	return messages;
}

const messages = createSampleMessages(203);



function DataSummary({ title, value }: { title: string; value: string }) {
	return (
		<div className="flex flex-1 rounded-2xl bg-lighterBg border-2 border-transparent p-5 sm:p-6 flex-col gap-3 w-full
                text-left whitespace-normal transition-all hover:border-faintWhite hover:-translate-y-[2px] 
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20">

			<div className="text-white/60 text-2xl font-semibold">
				{title}
			</div>
			<div className="text-white/80 text-4xl font-semibold">
				{value}
			</div>

		</div>
	)
}


export default function PromotionsPage() {

	// local state
	const [tab, setTab] = useState<"promotions" | "personalMarketer">("personalMarketer");
	const [selectedStatus, setSelectedStatus] = useState<string>("All");

	// zustand data
	const franchiseId = LocationStore((state) => state.franchiseId);
	const allPromotions = PromotionStore((state) => state.promotions);
	const personalMarketerEnabled = PromotionStore(
		(state) => state.personalMarketerEnabled,
	);
	const setPersonalMarketerEnabled = PromotionStore(
		(state) => state.setPersonalMarketerEnabled,
	);
	const promoMessages = messages;

	// hooks
	useEffect(() => {
		if (!franchiseId) return;
		PromotionStore.getState().getPersonalMarketerSettings();
		PromotionStore.getState().getRecentRuns();
		PromotionStore.getState().getRecentOutboundMessages();

		console.log("about to get promo messages")


	}, [franchiseId]);

	const filteredPromotions = useMemo(() => {
		return filterPromotionByStatus(allPromotions, selectedStatus);
	}, [allPromotions, selectedStatus]);

	// shared header for both tabs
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
			<div className="flex justify-between flex-col gap-4">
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
							<AddPromotionButton openPromotionModal={openPromotionModal} />
							<SelectStatus selectedStatus={selectedStatus} setSelectedStatus={setSelectedStatus} />
						</>
					)}
					{pageState === "personalMarketer" && (
						<>
							<SendBlastButton openBlastModal={openBlastModal} />
							<ActivatePersonalMarketer personalMarketerEnabled={personalMarketerEnabled} setPersonalMarketerEnabled={setPersonalMarketerEnabled} />
						</>
					)}
				</HeaderButtons>

			</div>
		)

	}

	// content organizer
	function Content({ subtitle, children }: { subtitle: string; children: React.ReactNode }) {
		return (
			<>
				<div className="flex flex-col gap-2">
					<div className="text-white/60 text-2xl font-semibold">
						{subtitle}
					</div>
					{children}
				</div>
			</>
		)
	}



	// page states
	function PersonalMarketerTab() {
		return (
			<>
				<Header pageState="personalMarketer" />
				<Content subtitle="Overview">
					<div className="flex flex-row gap-4">
						<DataSummary title="Customers Reached" value="100" />
						<DataSummary title="Value Generated" value="$1000" />
					</div>
				</Content>

				<Content subtitle="Sent Messages">
					<Paginator
						IteratableComponent={({ item }) => <MessageRow message={item} />}
						data={promoMessages}
					/>

				</Content>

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