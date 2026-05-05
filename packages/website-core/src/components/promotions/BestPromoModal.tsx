"use client";

import React from "react";
import {
	Dialog,
	DialogBackdrop,
	DialogPanel,
	DialogTitle,
	Transition,
	TransitionChild,
} from "@headlessui/react";
import { Xmark, Medal } from "iconoir-react";
import type { Promotion } from "@zorgo/universal/interfaces";

function formatCents(cents: number): string {
	return `$${(cents / 100).toFixed(2)}`;
}

interface BestPromoModalProps {
	promotion: Promotion | null;
	savingsAmount: number;
	onApply: () => void;
	onDismiss: () => void;
}

export function BestPromoModal({
	promotion,
	savingsAmount,
	onApply,
	onDismiss,
}: BestPromoModalProps) {
	return (
		<Transition show={promotion !== null}>
			<Dialog onClose={onDismiss} className="relative z-[9999]">
				<TransitionChild
					enter="ease-out duration-300"
					enterFrom="opacity-0"
					enterTo="opacity-100"
					leave="ease-in duration-200"
					leaveFrom="opacity-100"
					leaveTo="opacity-0">
					<DialogBackdrop className="fixed inset-0 bg-black/40 backdrop-blur-sm" />
				</TransitionChild>

				<div className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-4">
					<TransitionChild
						enter="ease-out duration-300"
						enterFrom="opacity-0 translate-y-full sm:translate-y-4 sm:scale-95"
						enterTo="opacity-100 translate-y-0 sm:scale-100"
						leave="ease-in duration-200"
						leaveFrom="opacity-100 translate-y-0 sm:scale-100"
						leaveTo="opacity-0 translate-y-full sm:translate-y-4 sm:scale-95">
						<DialogPanel className="relative w-full overflow-hidden rounded-t-3xl bg-white sm:max-w-sm sm:rounded-2xl">
							<button
								type="button"
								onClick={onDismiss}
								className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-black/5 text-gray-500 transition-colors hover:bg-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400"
								aria-label="Dismiss">
								<Xmark width={16} height={16} strokeWidth={2.5} />
							</button>

							<div className="flex flex-col items-center px-6 pb-4 pt-8">
								<div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gray-900 text-white">
									<Medal width={24} height={24} strokeWidth={2} />
								</div>
								<DialogTitle className="text-center text-xl font-bold tracking-tight text-gray-900">
									Deal unlocked!
								</DialogTitle>
								{promotion && (
									<p className="mt-1 text-center text-sm text-gray-500">
										{promotion.name}
									</p>
								)}
							</div>

							{savingsAmount > 0 && (
								<div className="mx-6 mb-4 rounded-2xl bg-gray-50 px-4 py-3 text-center">
									<div className="text-xs font-medium uppercase tracking-widest text-gray-400">
										You save
									</div>
									<div className="mt-0.5 text-3xl font-black tracking-tight text-gray-900">
										{formatCents(savingsAmount)}
									</div>
								</div>
							)}

							{promotion?.description && (
								<p className="px-6 pb-2 text-center text-sm text-gray-500">
									{promotion.description}
								</p>
							)}

							<div className="flex flex-col gap-2 px-6 pb-8 pt-2">
								<button
									type="button"
									onClick={onApply}
									className="w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2">
									Apply to my order
								</button>
								<button
									type="button"
									onClick={onDismiss}
									className="w-full rounded-xl py-3 text-sm font-medium text-gray-400 transition-colors hover:text-gray-600 focus-visible:outline-none">
									No thanks
								</button>
							</div>
						</DialogPanel>
					</TransitionChild>
				</div>
			</Dialog>
		</Transition>
	);
}
