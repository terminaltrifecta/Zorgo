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

export interface ConfirmationModalProps {
	open: boolean;
	header: string;
	subtitle?: string;
	description?: string;
	/** Short pill text displayed between the description and buttons (e.g. "Save $4.80"). */
	badge?: string;
	/** "row" (default) = side-by-side equal buttons; "column" = stacked, confirm on top. */
	buttonLayout?: "row" | "column";
	onConfirm?: () => void;
	onReject?: () => void;
	confirmText?: string;
	rejectText?: string;
}

export function ConfirmationModal({
	open,
	header,
	subtitle,
	description,
	badge,
	buttonLayout = "row",
	onConfirm,
	onReject,
	confirmText = "Confirm",
	rejectText = "Cancel",
}: ConfirmationModalProps) {
	const isRow = buttonLayout === "row";

	return (
		<Transition show={open}>
			<Dialog onClose={() => onReject?.()} className="relative z-[9999]">
				<TransitionChild
					enter="ease-out duration-200"
					enterFrom="opacity-0"
					enterTo="opacity-100"
					leave="ease-in duration-150"
					leaveFrom="opacity-100"
					leaveTo="opacity-0">
					<DialogBackdrop className="fixed inset-0 bg-black/40 backdrop-blur-sm" />
				</TransitionChild>

				<div className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-4">
					<TransitionChild
						enter="ease-out duration-200"
						enterFrom="opacity-0 translate-y-4 sm:scale-95"
						enterTo="opacity-100 translate-y-0 sm:scale-100"
						leave="ease-in duration-150"
						leaveFrom="opacity-100 translate-y-0 sm:scale-100"
						leaveTo="opacity-0 translate-y-4 sm:scale-95">
						<DialogPanel className="w-full overflow-hidden rounded-t-3xl bg-white px-6 pb-8 pt-6 sm:max-w-sm sm:rounded-2xl">
							{/* Text content */}
							<div className="mb-5 flex flex-col gap-1">
								<DialogTitle className="text-lg font-bold tracking-tight text-gray-900">
									{header}
								</DialogTitle>
								{subtitle ? (
									<p className="text-sm font-medium text-gray-700">{subtitle}</p>
								) : null}
								{description ? (
									<p className="text-sm leading-5 text-gray-500">{description}</p>
								) : null}
							</div>

							{/* Optional badge */}
							{badge ? (
								<div className="mb-5 inline-flex rounded-lg bg-gray-100 px-4 py-2">
									<span className="text-sm font-semibold text-gray-900">{badge}</span>
								</div>
							) : null}

							{/* Buttons */}
							{isRow ? (
								<div className="flex gap-3">
									<button
										type="button"
										onClick={onReject}
										className="flex-1 rounded-xl border border-gray-200 py-3 text-sm font-semibold text-gray-500 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300">
										{rejectText}
									</button>
									<button
										type="button"
										onClick={onConfirm}
										className="flex-1 rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2">
										{confirmText}
									</button>
								</div>
							) : (
								<div className="flex flex-col gap-2">
									<button
										type="button"
										onClick={onConfirm}
										className="w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2">
										{confirmText}
									</button>
									<button
										type="button"
										onClick={onReject}
										className="w-full rounded-xl py-3 text-sm font-medium text-gray-400 transition-colors hover:text-gray-600 focus-visible:outline-none">
										{rejectText}
									</button>
								</div>
							)}
						</DialogPanel>
					</TransitionChild>
				</div>
			</Dialog>
		</Transition>
	);
}
