"use client";

import { Dialog, DialogPanel, Transition, TransitionChild } from "@headlessui/react";
import { Fragment } from "react";

// Right-sliding panel shell. Callers retain their own content across the close
// transition (pass `children` only while there's something to show) so the body
// doesn't blank mid-slide. Used by the event SidePanel and the health CheckPanel.
export function SlideOver({
	open,
	onClose,
	children,
}: {
	open: boolean;
	onClose: () => void;
	children: React.ReactNode;
}) {
	return (
		<Transition show={open} as={Fragment}>
			<Dialog onClose={onClose} className="relative z-50">
				<TransitionChild
					as={Fragment}
					enter="ease-out duration-250"
					enterFrom="translate-x-full"
					enterTo="translate-x-0"
					leave="ease-in duration-200"
					leaveFrom="translate-x-0"
					leaveTo="translate-x-full"
				>
					<DialogPanel className="fixed inset-y-0 right-0 w-full max-w-[480px] overflow-y-auto border-l border-faintWhite bg-primaryBg shadow-[-12px_0_32px_-12px_rgba(0,0,0,0.6)]">
						{children}
					</DialogPanel>
				</TransitionChild>
			</Dialog>
		</Transition>
	);
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<div className="flex flex-col gap-3">
			<h3 className="text-xs uppercase tracking-wide text-white/40">{title}</h3>
			{children}
		</div>
	);
}
