"use client";

import { useModalStore } from "@zorgo";
import {
	Dialog,
	DialogPanel,
	DialogTitle,
	Transition,
	TransitionChild,
} from "@headlessui/react";
import { Fragment } from "react";
import { ItemModal } from "@/app/(dashboard)/menu/components/itemModal";
import { ItemVariantModal } from "@/app/(dashboard)/menu/components/itemVariantModal";
import { RuleModal } from "@/app/(dashboard)/menu/components/ruleModal";
import { SelectionModal } from "@/app/(dashboard)/menu/components/selectionModal";
import { SelectionModal } from "@/app/(dashboard)/menu/components/selectionModal";
import { X } from "lucide-react";

const MODAL_COMPONENTS: Record<string, React.ComponentType<any>> = {
	ITEM_MODAL: ItemModal,
	ITEM_VARIANT_MODAL: ItemVariantModal,
	RULE_MODAL: RuleModal,
	SELECTION_MODAL: SelectionModal,
	SELECTION_MODAL: SelectionModal,
};

export function ModalMounter() {
	const stack = useModalStore((state) => state.stack);
	const close = useModalStore((state) => state.close);

	const isOpen = stack.length > 0;

	if (!isOpen) return null;

	return (
		<Transition appear show={isOpen} as={Fragment}>
			<Dialog as="div" className="flex flex-col relative z-50" onClose={close}>
				<TransitionChild
					as={Fragment}
					enter="ease-out duration-300"
					enterFrom="opacity-0"
					enterTo="opacity-100"
					leave="ease-in duration-200"
					leaveFrom="opacity-100"
					leaveTo="opacity-0"
				>
					<div className="fixed inset-0 bg-black/25" />
				</TransitionChild>

				<div className="fixed flex inset-0 p-8 justify-center items-center">
					<TransitionChild
						as={Fragment}
						enter="ease-out duration-300"
						enterFrom="opacity-0 scale-95"
						enterTo="opacity-100 scale-100"
						leave="ease-in duration-200"
						leaveFrom="opacity-100 scale-100"
						leaveTo="opacity-0 scale-95"
					>
						<DialogPanel className="max-h-[90%] flex flex-col w-full max-w-3xl transform rounded-2xl bg-white pt-16 p-8 lg:px-12 text-left shadow-lg transition-all overflow-hidden">
							<div className="absolute right-4 top-4">
								<button
									type="button"
									className="rounded-lg p-2 bg-gray-100 hover:"
									onClick={close}
								>
									<X className="h-4 w-4 text-fontColor" />
								</button>
							</div>
							{/* Render all modals in stack, but only show the topmost one */}
							{stack.map((modal, index) => {
								const Component = MODAL_COMPONENTS[modal.type];
								if (!Component) {
									console.warn(
										`No modal component found for type: ${modal.type}`
									);
									return null;
								}
								const isTop = index === stack.length - 1;
								return (
									<div
										key={`${modal.type}-${index}`}
										className={
											isTop ? "flex-1 min-h-0 flex flex-col" : "hidden"
										}
									>
										<Component {...modal.props} />
									</div>
								);
							})}
						</DialogPanel>
					</TransitionChild>
				</div>
			</Dialog>
		</Transition>
	);
}
