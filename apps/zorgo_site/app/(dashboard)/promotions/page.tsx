"use client";

import { useState, useEffect, useMemo } from "react";
import {
	LocationStore,
	PromoMessage,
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


function buildPromoMessageParams(franchiseId: number | null): MetricRequestParams | null {
	if (!franchiseId) return null;
	const end = new Date();
	const start = new Date(end.getTime() - 1000 * 60 * 60 * 24 * 365 * 5);
	return {
		metricId: "promo_messages",
		franchiseId,
		startDate: start.toISOString(),
		endDate: end.toISOString(),
		groupSize: "day",
		comparison: "none",
		timezone: "UTC",
		page: 1,
		pageSize: 500,
	};
}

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

	const promoMessageParams = useMemo(
		() => buildPromoMessageParams(franchiseId ?? null),
		[franchiseId],
	);
	const {
		data: promoMessageMetric,
		loading: promoMessagesLoading,
		error: promoMessagesError,
	} = useMetric(promoMessageParams);

	const promoMessages = useMemo(() => {
		if (!promoMessageMetric || promoMessageMetric.result.kind !== "table") return [];
		const { columns, rows } = promoMessageMetric.result;
		return rows.map((row) => {
			const keyedRow = Object.fromEntries(
				columns.map((col, idx) => [col.key, row[idx]]),
			);
			return keyedRow as unknown as PromoMessage;
		});
	}, [promoMessageMetric]);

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
				description: "Automatically send promotional messages to your customers.",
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

							<div className="text-right text-[25px] text-white/40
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
		const customersReached = useMemo(() => {
			return promoMessages.filter((m) => m.status !== "error").length;
		}, [promoMessages]);
		const valueGenerated = useMemo(() => {
			return promoMessages.filter((m) => m.status === "ordered").reduce((acc, m) => acc + (m.order_value ?? 0), 0);
		}, [promoMessages]);

		return (
			<>
				<Header pageState="personalMarketer" />
				<Content subtitle="Overview">
					<div className="flex flex-row gap-4">
						<DataSummary title="Customers Reached" value={customersReached.toString()} />
						<DataSummary title="Dollars Generated by Personal Marketer" value={`$${(valueGenerated / 100).toFixed(2)}`} />
					</div>
				</Content>

				<Content subtitle="Sent Messages">
					{promoMessagesLoading && (
						<div className="text-white/60">Loading messages...</div>
					)}
					{promoMessagesError && (
						<div className="text-red-300">{promoMessagesError}</div>
					)}
					<Paginator
						IteratableComponent={({ item }) => (
							<MessageRow
								message={item}
								onPress={() => openPromoMessageModal(item)}
							/>
						)}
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