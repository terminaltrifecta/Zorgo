"use client";

import { useModalStore } from "@zorgo";
import {
	Dialog,
	DialogPanel,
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

	if (!activeModal && !isOpen) return null;

	// Even if there's no activeModal, we might still be in the closing animation,
	// so we keep rendering but rely on `isOpen` to control visibility.
	// However, to render the *content*, we need a component type.
	// If stack is empty, isOpen is false, we can safely render nothing or keep previous.
	// For simplicity, if no active modal, return null (Headless UI handles unmounting).
	if (!activeModal) return null;

	const Component = MODAL_COMPONENTS[activeModal.type];

	if (!Component) {
		console.warn(`No modal component found for type: ${activeModal.type}`);
		return null;
	}

	return (
		<Transition appear show={isOpen} as={Fragment}>
			<Dialog as="div" className="relative z-50" onClose={close}>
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
						<DialogPanel className="h-[90%] w-full max-w-3xl transform rounded-2xl bg-white pt-16 px-12 text-left shadow-lg transition-all">
							<div className="absolute right-4 top-4">
								<button
									type="button"
									className="rounded-lg p-2 bg-gray-100 hover:"
									onClick={close}
								>
									<X className="h-4 w-4 text-fontColor" />
								</button>
							</div>
							<Component {...activeModal.props} />
						</DialogPanel>
					</TransitionChild>
				</div>
			</Dialog>
		</Transition>
	);
}
