"use client";

import { Fragment } from "react";
import {
	Dialog,
	DialogPanel,
	Transition,
	TransitionChild,
} from "@headlessui/react";
import { useModalStore } from "@zorgo";
import { OrderPreviewModal, ConfirmationModal } from "@zorgo/universal/components";

const MODAL_COMPONENTS: Record<string, React.ComponentType<any>> = {
	ORDER_PREVIEW_MODAL: OrderPreviewModal,
	CONFIRMATION_MODAL: ConfirmationModal,
};

export function ModalMounter() {
	const stack = useModalStore((state) => state.stack);
	const close = useModalStore((state) => state.close);

	const isOpen = stack.length > 0;
	const currentModal = stack[stack.length - 1];
	const Component = currentModal ? MODAL_COMPONENTS[currentModal.type] : null;
	const isSheet = currentModal?.displayStyle === "sheet";

	if (!isOpen) return null;

	return (
		<Transition appear show={isOpen} as={Fragment}>
			<Dialog as="div" className="relative z-50" onClose={close}>
				<TransitionChild
					as={Fragment}
					enter="ease-out duration-200"
					enterFrom="opacity-0"
					enterTo="opacity-100"
					leave="ease-in duration-200"
					leaveFrom="opacity-100"
					leaveTo="opacity-0"
				>
					<div className="fixed inset-0 bg-black/60" />
				</TransitionChild>

				<div className="fixed inset-0 flex items-center justify-center p-4 sm:p-8">
					<TransitionChild
						as={Fragment}
						enter="ease-out duration-200"
						enterFrom="opacity-0 scale-95"
						enterTo="opacity-100 scale-100"
						leave="ease-in duration-200"
						leaveFrom="opacity-100 scale-100"
						leaveTo="opacity-0 scale-95"
					>
						<DialogPanel className={`flex max-h-[90vh] w-full flex-col overflow-y-auto rounded-2xl border border-white/10 bg-neutral-900 p-6 text-left text-white shadow-xl ${isSheet ? "max-w-5xl" : "max-w-lg"}`}>
							{Component && currentModal && (
								<Component {...currentModal.props} />
							)}
						</DialogPanel>
					</TransitionChild>
				</div>
			</Dialog>
		</Transition>
	);
}
