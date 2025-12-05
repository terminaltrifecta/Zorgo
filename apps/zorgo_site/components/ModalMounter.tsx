"use client";

import {
	Category,
	ItemVariant,
	MenuItem,
	Promotion,
	Rule,
	useModalStore,
} from "@zorgo";
import {
	Dialog,
	DialogPanel,
	DialogTitle,
	Transition,
	TransitionChild,
	Button,
} from "@headlessui/react";
import { Fragment } from "react";
import { ItemModal } from "@/app/(dashboard)/menu/components/itemModal";
import { ItemVariantModal } from "@/app/(dashboard)/menu/components/itemVariantModal";
import { RuleModal } from "@/app/(dashboard)/menu/components/ruleModal";
import { X, CornerDownLeft, Trash } from "lucide-react";
import { twMerge } from "tailwind-merge";
import { CategoryModal } from "@/app/(dashboard)/menu/components/categoryModal";
import { PromotionModal } from "@/app/(dashboard)/promotions/components/PromotionModal";

const MODAL_COMPONENTS: Record<string, React.ComponentType<any>> = {
	ITEM_MODAL: ItemModal,
	ITEM_VARIANT_MODAL: ItemVariantModal,
	RULE_MODAL: RuleModal,
	CATEGORY_MODAL: CategoryModal,
	PROMOTION_MODAL: PromotionModal,
};

export function openItemModal(item?: MenuItem, category?: Category) {
	useModalStore.getState().openModal({
		type: "ITEM_MODAL",
		props: { item, category },
	});
}

export function openCategoryModal(category?: Category) {
	useModalStore.getState().openModal({
		type: "CATEGORY_MODAL",
		props: { category },
	});
}

export function openRuleModal(rule?: Rule) {
	useModalStore.getState().openModal({
		type: "RULE_MODAL",
		props: { rule },
	});
}

export function openItemVariantModal(
	item?: MenuItem,
	variant?: ItemVariant,
	category?: Category
) {
	useModalStore.getState().openModal({
		type: "ITEM_VARIANT_MODAL",
		props: { item, variant, category },
	});
}

export function openPromotionModal(promotion?: Promotion) {
	useModalStore.getState().openModal({
		type: "PROMOTION_MODAL",
		props: { promotion: promotion || null },
	});
}

export function ModalMounter() {
	const stack = useModalStore((state) => state.stack);
	const config = useModalStore((state) => state.config);
	const close = useModalStore((state) => state.close);
	const goBack = useModalStore((state) => state.goBack);

	const isOpen = stack.length > 0;
	const currentModal = stack[stack.length - 1];
	const Component = currentModal ? MODAL_COMPONENTS[currentModal.type] : null;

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
							{/* Close Button */}
							<div className="absolute right-4 top-4">
								<button
									type="button"
									className="rounded-lg p-2 bg-gray-100 hover:bg-gray-200 transition-colors"
									onClick={close}
								>
									<X className="h-4 w-4 text-fontColor" />
								</button>
							</div>

							{/* Header - rendered from config */}
							{config && (
								<div className="flex justify-between">
									<div className="flex flex-col gap-4 pb-4 shrink-0">
										<DialogTitle className="text-4xl font-bold">
											{config.title}
										</DialogTitle>
										<div className="text-lg">{config.description}</div>
									</div>

									{config.onDelete && ( // if they provide a delete function, render the button
										<Button
											className="p-4 h-min w-min aspect-square bg-red-500 text-white rounded-xl"
											onClick={() => {
												config.onDelete!();
												goBack();
											}}
										>
											<Trash className="w-4 h-4" />
										</Button>
									)}
								</div>
							)}

							{/* Body - rendered by modal component */}
							<div className="flex-1 min-h-0 flex flex-col">
								{Component && currentModal && (
									<Component {...currentModal.props} />
								)}
							</div>

							{/* Footer - rendered from config */}
							{config && (
								<div className="flex gap-4 w-full py-4 shrink-0 bg-white">
									{stack.length > 1 && (
										<Button
											onClick={goBack}
											className="flex gap-2 justify-center items-center w-1/3 max-w-32 p-4 text-gray-700 text-center rounded-xl bg-gray-200 hover:bg-gray-300 transition-colors"
										>
											Return
											<CornerDownLeft className="w-5 h-5" />
										</Button>
									)}
									<Button
										className={twMerge(
											"p-6 text-white text-center rounded-xl flex-1 transition-colors bg-zirple-300",
											config.action.disabled && "opacity-50 cursor-not-allowed"
										)}
										onClick={config.action.onClick}
										disabled={config.action.disabled}
									>
										{config.action.label}
									</Button>
								</div>
							)}
						</DialogPanel>
					</TransitionChild>
				</div>
			</Dialog>
		</Transition>
	);
}
