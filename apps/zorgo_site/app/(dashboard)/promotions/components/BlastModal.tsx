"use client";

import { useState } from "react";
import {
	Listbox,
	ListboxButton,
	ListboxOption,
	ListboxOptions,
} from "@headlessui/react";
import { PromotionStore, useLocationStore, useModalStore } from "@zorgo";
import { ChevronDown, Megaphone, TriangleAlert } from "lucide-react";
import { twMerge } from "tailwind-merge";
import ModalBase from "@/components/ModalBase";
import { renderDiscount } from "../utils";

export function BlastModal() {
	const promotions = PromotionStore((state) => state.promotions);
	const createBlastRun = PromotionStore((state) => state.createBlastRun);
	const franchiseId = useLocationStore((state) => state.franchiseId);
	const close = useModalStore((state) => state.close);

	const activePromotions = promotions.filter((p) => p.is_active);

	const [selectedPromotionId, setSelectedPromotionId] = useState<number | null>(
		activePromotions[0]?.id ?? null,
	);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const selectedPromotion = activePromotions.find(
		(p) => p.id === selectedPromotionId,
	);

	async function handleSend() {
		if (!franchiseId || !selectedPromotionId) return;
		setLoading(true);
		setError(null);
		try {
			await createBlastRun(franchiseId, selectedPromotionId);
			close();
		} catch (err: any) {
			setError(err?.message ?? "Something went wrong. Please try again.");
		} finally {
			setLoading(false);
		}
	}

	return (
		<ModalBase
			title="Send Promotional Blast"
			description="Send a one-time SMS to all subscribed customers advertising a promotion."
			saveLabel={loading ? "Sending…" : "Send Blast"}
			onSave={handleSend}
			saveDisabled={loading || !selectedPromotionId}
		>
			<div className="flex flex-col gap-6 py-4 overflow-y-auto">
				{/* Promotion selector */}
				<div className="flex flex-col gap-2">
					<label className="text-sm font-medium text-white/70">
						Select promotion
					</label>

					{activePromotions.length === 0 ? (
						<p className="text-white/50 text-sm">
							No active promotions. Create and activate a promotion first.
						</p>
					) : (
						<Listbox value={selectedPromotionId} onChange={setSelectedPromotionId}>
							<ListboxButton className="flex justify-between items-center w-full rounded-xl border border-faintWhite bg-lighterBg px-4 py-3 text-left text-white hover:border-white/70 transition-colors">
								<span className="flex items-center gap-2">
									<Megaphone className="w-4 h-4 text-white/50 shrink-0" />
									<span>
										{selectedPromotion
											? `${selectedPromotion.name} — ${renderDiscount(selectedPromotion)}`
											: "Pick a promotion"}
									</span>
								</span>
								<ChevronDown strokeWidth={2.5} className="h-4 w-4 text-white/50 shrink-0" />
							</ListboxButton>
							<ListboxOptions
								anchor="bottom"
								className="focus:outline-none bg-primaryBg text-white rounded-xl border-2 border-faintWhite shadow-xl mt-1 overflow-hidden z-50 w-[var(--button-width)]"
							>
								{activePromotions.map((promo) => (
									<ListboxOption
										key={promo.id}
										value={promo.id}
										className="px-4 py-3 cursor-pointer data-[focus]:bg-lighterBg transition-colors"
									>
										<span className="font-medium">{promo.name}</span>
										<span className="text-white/50 ml-2 text-sm">
											{renderDiscount(promo)}
										</span>
									</ListboxOption>
								))}
							</ListboxOptions>
						</Listbox>
					)}
				</div>

				{/* Warning callout */}
				<div className="flex gap-3 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-4">
					<TriangleAlert className="w-5 h-5 text-yellow-400 shrink-0 mt-0.5" />
					<div className="flex flex-col gap-1">
						<p className="text-sm font-semibold text-yellow-300">
							Sends to all SMS subscribers
						</p>
						<p className="text-sm text-white/60">
							Every customer who opted in to SMS marketing will receive this
							message today, regardless of when they last received one. Their
							cooldown period will reset after this blast.
						</p>
					</div>
				</div>

				{/* Error */}
				{error && (
					<p className={twMerge("text-sm text-red-400 font-medium")}>{error}</p>
				)}
			</div>
		</ModalBase>
	);
}
