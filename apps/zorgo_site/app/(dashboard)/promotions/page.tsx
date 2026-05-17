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

const sampleMessages: PromoMessage[] = [
	{
		customer_id: 1,
		customer_first_name: "Andrew",
		customer_last_name: "Hanna",
		will_send_at: new Date("2026-01-26T12:00:00Z"),
		date_created_at: new Date("2026-01-26T12:00:00Z"),
		formatted_date_will_send_at: "01/26 12:00PM EST",
		formatted_date_created: "01/26 12:00PM EST",
		promo_type: "text",
		strategy_id: 1,
		strategy_name: "Promotional Blast",
		status: "ordered",
		order_value: 1000,
	},
	{
		customer_id: 1,
		customer_first_name: "Gio",
		customer_last_name: "Mandwee",
		will_send_at: new Date("2026-01-26T12:00:00Z"),
		date_created_at: new Date("2026-01-26T12:00:00Z"),
		formatted_date_will_send_at: "01/26 12:00PM EST",
		formatted_date_created: "01/26 12:00PM EST",
		promo_type: "text",
		strategy_id: 1,
		strategy_name: "Promotional Blast",
		status: "ignored",
		order_value: 0,
	},
	{
		customer_id: 1,
		customer_first_name: "Aiden",
		customer_last_name: "Alazo",
		will_send_at: new Date("2026-01-26T12:00:00Z"),
		date_created_at: new Date("2026-01-26T12:00:00Z"),
		formatted_date_will_send_at: "01/26 12:00PM EST",
		formatted_date_created: "01/26 12:00PM EST",
		promo_type: "text",
		strategy_id: 1,
		strategy_name: "Promotional Blast",
		status: "error",
		order_value: 0,
	}
];

export default function PromotionsPage() {

	// local state
	const [tab, setTab] = useState<"promotions" | "personalMarketer">("promotions");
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

	// hooks
	useEffect(() => {
		if (!franchiseId) return;
		PromotionStore.getState().getPersonalMarketerSettings();
		PromotionStore.getState().getRecentRuns();
		PromotionStore.getState().getRecentOutboundMessages();
	}, [selectedStatus, franchiseId, allPromotions]);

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
				<Content subtitle="Message Queue">
					<MessageQueueTimelinePrototype />
				</Content>
				<Content subtitle="Sent Messages">
					<div className="h-16">
						<MessageRow message={sampleMessages[2]!} />

					</div>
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