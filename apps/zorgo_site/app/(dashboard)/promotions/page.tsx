"use client";

import { useState, useEffect, useMemo } from "react";
import {
	LocationStore,
	PromotionStore,
	useMetric,
	type MetricRequestParams,
} from "@zorgo";
import { Star } from "lucide-react";
import { openBlastModal, openPromoMessageModal, openPromotionModal } from "@/components/ModalMounter";
import { filterPromotionByStatus } from "@zorgo/universal/utils/priceUtils";
import MessageRow from "./components/PersonalMarketer/MessageRow";
import {
	HeaderButtons,
	SendBlastButton,
	ActivatePersonalMarketer,
	AddPromotionButton,
	SelectStatus,
	PromotionCards,
} from "./components/InteractiveComponents";
import Paginator from "@/components/Paginator";
import { useGetOutboundMessages } from "@zorgo/universal/store/PromoUtils/hooks";
import Header from "./components/PersonalMarketer/Header";
import Content from "./components/PersonalMarketer/ContentBox";


function DataSummary({ title, value }: { title: string; value: string }) {
	return (
		<div className="flex flex-1 rounded-2xl bg-lighterBg border-2 border-transparent p-5 sm:p-6 flex-col gap-3 w-full
                text-left whitespace-normal transition-all hover:border-faintWhite hover:-translate-y-[2px] 
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20">


			<div className="text-white/80 text-4xl font-semibold">
				{value}
			</div>
			<div className="text-white/60 text-lg">
				{title}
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

	const { messages, loading, error } = useGetOutboundMessages(franchiseId);


	// hooks
	useEffect(() => {
		if (!franchiseId) return;
		PromotionStore.getState().getPersonalMarketerSettings();
		PromotionStore.getState().getRecentRuns();


	}, [franchiseId]);


	const filteredPromotions = useMemo(() => {
		return filterPromotionByStatus(allPromotions, selectedStatus);
	}, [allPromotions, selectedStatus]);
	const isPersonalMarketerLocked = tab === "personalMarketer" && !personalMarketerEnabled;

	useEffect(() => {
		if (!isPersonalMarketerLocked) return;

		const previousBodyOverflow = document.body.style.overflow;
		const previousHtmlOverflow = document.documentElement.style.overflow;

		document.body.style.overflow = "hidden";
		document.documentElement.style.overflow = "hidden";

		const preventScroll = (event: WheelEvent | TouchEvent) => {
			event.preventDefault();
		};
		const preventArrowScroll = (event: KeyboardEvent) => {
			const blockedKeys = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "];
			if (blockedKeys.includes(event.key)) {
				event.preventDefault();
			}
		};

		window.addEventListener("wheel", preventScroll, { passive: false });
		window.addEventListener("touchmove", preventScroll, { passive: false });
		window.addEventListener("keydown", preventArrowScroll);

		return () => {
			document.body.style.overflow = previousBodyOverflow;
			document.documentElement.style.overflow = previousHtmlOverflow;
			window.removeEventListener("wheel", preventScroll);
			window.removeEventListener("touchmove", preventScroll);
			window.removeEventListener("keydown", preventArrowScroll);
		};
	}, [isPersonalMarketerLocked]);

	// shared header for both tabs


	// content organizer


	// page states
	function PersonalMarketerTab() {
		const customersReached = useMemo(() => {
			return messages.filter((m) => m.status !== "error").length;
		}, [messages]);
		const valueGenerated = useMemo(() => {
			return messages.filter((m) => m.status === "ordered").reduce((acc, m) => acc + (m.order_value ?? 0), 0);
		}, [messages]);

		return (
			<>
				<Header
					pageState="personalMarketer"
					setTab={setTab}
					selectedStatus={selectedStatus}
					setSelectedStatus={setSelectedStatus}
					personalMarketerEnabled={personalMarketerEnabled}
					setPersonalMarketerEnabled={setPersonalMarketerEnabled}
				/>

				<div className="relative">
					{!personalMarketerEnabled && (
						<>
							<div className="pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center bg-gradient-to-b from-transparent via-black/85 to-black/90
							transition-all duration-300 ease-in-out
							">
								<h1 className="text-white text-2xl font-bold text-center px-48">
									Enable Personal Marketer to view your sent messages and see outreach information.
								</h1>
							</div>
							<div className="absolute inset-0 z-40" aria-hidden="true" />
						</>
					)}

					<div className="relative z-30">
						<Content subtitle="Overview">
							<div className="flex flex-row gap-4">
								<DataSummary title="Customers Reached" value={customersReached.toString()} />
								<DataSummary title="Dollars Generated by Personal Marketer" value={`$${(valueGenerated / 100).toFixed(2)}`} />
							</div>
						</Content>


						<Content subtitle="Sent Messages">
							{loading && (
								<div className="text-white/60">Loading messages...</div>
							)}
							{error && (
								<div className="text-red-300">{error}</div>
							)}
							<Paginator
								pageSize={10}
								IteratableComponent={({ item }) => (
									<MessageRow
										message={item}
										onPress={() => openPromoMessageModal(item)}
									/>
								)}
								data={messages}
							/>

						</Content>
					</div>
				</div>



			</>
		)
	}

	function PromotionsTab() {
		return (
			<>

				<Header
					pageState="promotions"
					setTab={setTab}
					selectedStatus={selectedStatus}
					setSelectedStatus={setSelectedStatus}
					personalMarketerEnabled={personalMarketerEnabled}
					setPersonalMarketerEnabled={setPersonalMarketerEnabled}
				/>
				<Content subtitle="Promotions">
					<PromotionCards filteredPromotions={filteredPromotions} />
				</Content>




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