"use client";

import { Rule, useModalStore, ComponentType, Component, Order } from "@zorgo";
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
import { X } from "lucide-react";
import { CategoryModal } from "@/app/(dashboard)/menu/components/categoryModal";
import { PromotionModal } from "@/app/(dashboard)/promotions/components/PromotionModal";
import { ComponentModal } from "@/app/(dashboard)/components/components/ComponentModal";
import { IngredientModal } from "@/app/(dashboard)/ingredients/components/IngredientModal";
import { AddIngredientModal } from "@/app/(dashboard)/ingredients/components/AddIngredientModal";
import { LocationModal } from "@/app/(dashboard)/franchise/components/LocationModal";
import { OrderPreviewModal } from "@/app/(dashboard)/dashboard/components/OrderPreviewModal";
import { SystemErrorModal } from "@/app/(dashboard)/dashboard/developer/components/SystemErrorModal";
import { DeviceHealthDetailModal } from "@/app/(dashboard)/dashboard/developer/components/DeviceHealthDetailModal";
import { DeviceHealthBucketModal } from "@/app/(dashboard)/dashboard/developer/components/DeviceHealthBucketModal";
import ConfirmationModal from "@/components/ConfirmationModal";
import { cn } from "@/lib/utils";

interface ConfirmationModalProps {
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void | Promise<void>;
}

interface RuleModalProps {
    modificationType?: "item" | "variant" | "category";
    parentName?: string;
    parentId?: number;
    rule?: Rule;
}

const MODAL_COMPONENTS: Record<string, React.ComponentType<any>> = {
	ITEM_MODAL: ItemModal,
	ITEM_VARIANT_MODAL: ItemVariantModal,
	RULE_MODAL: RuleModal,
	CATEGORY_MODAL: CategoryModal,
	PROMOTION_MODAL: PromotionModal,
	COMPONENT_MODAL: ComponentModal,
	INGREDIENT_MODAL: IngredientModal,
	ADD_INGREDIENT_MODAL: AddIngredientModal,
	LOCATION_MODAL: LocationModal,
	CONFIRMATION_MODAL: ConfirmationModal,
	ORDER_PREVIEW_MODAL: OrderPreviewModal,
	SYSTEM_ERROR_MODAL: SystemErrorModal,
    DEVICE_HEALTH_DETAIL_MODAL: DeviceHealthDetailModal,
    DEVICE_HEALTH_BUCKET_MODAL: DeviceHealthBucketModal,
};

export function openItemModal(
    itemId?: number,
    categoryId?: number,
    opts?: { isCatering?: boolean },
) {
    useModalStore.getState().openModal({
        type: "ITEM_MODAL",
        props: { itemId, categoryId, isCatering: opts?.isCatering },
    });
}

export function openCategoryModal(categoryId?: number) {
    useModalStore.getState().openModal({
        type: "CATEGORY_MODAL",
        props: { categoryId },
    });
}

export function openRuleModal(props: RuleModalProps) {
    useModalStore.getState().openModal({
        type: "RULE_MODAL",
        props,
    });
}

export function openItemVariantModal(
    baseItemId: number,
    variantId?: number,
    categoryId?: number,
) {
    useModalStore.getState().openModal({
        type: "ITEM_VARIANT_MODAL",
        props: { baseItemId, variantId, categoryId },
    });
}

export function openPromotionModal(promotionId?: number) {
    useModalStore.getState().openModal({
        type: "PROMOTION_MODAL",
        props: { promotionId },
    });
}

export function openComponentModal(component?: Component) {
    console.log("opening component modal with component:", component);
    useModalStore.getState().openModal({
        type: "COMPONENT_MODAL",
        props: { component },
    });
}

export function openIngredientModal(ingredientId: number, name: string) {
	useModalStore.getState().openModal({
		type: "INGREDIENT_MODAL",
		props: { ingredientId, name },
	});
}

export function openAddIngredientModal() {
	useModalStore.getState().openModal({
		type: "ADD_INGREDIENT_MODAL",
		props: {},
	});
}

export function openLocationModal(locationId: number) {
    useModalStore.getState().openModal({
        type: "LOCATION_MODAL",
        props: { locationId, isNew: false },
    });
}

export function openNewLocationModal(franchiseId: number) {
    useModalStore.getState().openModal({
        type: "LOCATION_MODAL",
        props: { franchiseId, isNew: true },
    });
}

export function openConfirmationModal(props: ConfirmationModalProps) {
    useModalStore.getState().openModal({
        type: "CONFIRMATION_MODAL",
        props,
    });
}

export function openOrderPreviewModal(order: Order) {
    useModalStore.getState().openModal({
        type: "ORDER_PREVIEW_MODAL",
        props: { order },
    });
}

export function ModalMounter() {
    const stack = useModalStore((state) => state.stack);
    const close = useModalStore((state) => state.close);

    const isOpen = stack.length > 0;
    const currentModal = stack[stack.length - 1];
    const Component = currentModal ? MODAL_COMPONENTS[currentModal.type] : null;
    const isDevMetricModal =
        currentModal?.type === "DEVICE_HEALTH_DETAIL_MODAL" ||
        currentModal?.type === "DEVICE_HEALTH_BUCKET_MODAL" ||
        currentModal?.type === "SYSTEM_ERROR_MODAL";

    if (!isOpen) return null;

    return (
        <Transition appear show={isOpen} as={Fragment}>
            <Dialog
                as="div"
                className="flex flex-col relative z-50"
                onClose={close}
            >
                <TransitionChild
                    as={Fragment}
                    enter="ease-out duration-200"
                    enterFrom="opacity-0"
                    enterTo="opacity-100"
                    leave="ease-in duration-200"
                    leaveFrom="opacity-100"
                    leaveTo="opacity-0"
                >
                    <div className="fixed inset-0 bg-black/50" />
                </TransitionChild>

                <div className="fixed flex inset-0 p-4 sm:p-8 justify-center items-center">
                    <TransitionChild
                        as={Fragment}
                        enter="ease-out duration-200"
                        enterFrom="opacity-0 scale-95"
                        enterTo="opacity-100 scale-100"
                        leave="ease-in duration-200"
                        leaveFrom="opacity-100 scale-100"
                        leaveTo="opacity-0 scale-95"
                    >
                        <DialogPanel
                            className={cn(
                                "max-h-[90vh] flex flex-col w-full max-w-[calc(100vw-2rem)] sm:max-w-3xl transform rounded-2xl pt-12 sm:pt-16 p-4 sm:p-8 lg:px-12 text-left shadow-lg transition-all overflow-hidden",
                                isDevMetricModal
                                    ? "bg-backgroundBlack text-white border border-white/15"
                                    : "bg-card",
                            )}
                        >
                            {/* Close Button */}
                            <div className="absolute right-4 top-4">
                                <button
                                    type="button"
                                    className={cn(
                                        "rounded-lg p-2 transition-colors",
                                        isDevMetricModal
                                            ? "bg-white/10 hover:bg-white/15 text-white"
                                            : "bg-muted hover:bg-muted/70",
                                    )}
                                    onClick={close}
                                >
                                    <X
                                        className={cn(
                                            "h-4 w-4",
                                            isDevMetricModal
                                                ? "text-white"
                                                : "text-fontColor",
                                        )}
                                    />
                                </button>
                            </div>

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
