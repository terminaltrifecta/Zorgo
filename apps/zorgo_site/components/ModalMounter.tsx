"use client";

import { Rule, useModalStore, ComponentType, Component, Order, MessageResult } from "@zorgo";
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
import { CategoryModal } from "@/app/(dashboard)/menu/components/categoryModal";
import { PromotionModal } from "@/app/(dashboard)/promotions/components/PromotionModal";
import { BlastModal } from "@/app/(dashboard)/promotions/components/BlastModal";
import { PromoMessageModal } from "@/app/(dashboard)/promotions/components/PromoMessageModal";
import { ComponentDefinitionModal } from "@/app/(dashboard)/components/components/ComponentDefinitionModal";
import { ComponentStockModal } from "@/app/(dashboard)/batch-prep/components/ComponentStockModal";
import { AddComponentModal } from "@/app/(dashboard)/components/components/AddComponentModal";
import { IngredientModal } from "@/app/(dashboard)/ingredients/components/IngredientModal";
import { AddIngredientModal } from "@/app/(dashboard)/ingredients/components/AddIngredientModal";
import { LocationModal } from "@/app/(dashboard)/franchise-details/components/LocationModal";
import { OrderPreviewModal } from "@zorgo/universal/components";
import ConfirmationModal from "@/components/ConfirmationModal";
import { SkillConfigModal } from "@/app/(dashboard)/skills/components/SkillConfigModal";
import { ScalingBehaviorModal, type ScalingBehaviorModalProps } from "@/components/ScalingBehaviorModal";
import { InviteUsersModal, type InviteUsersModalProps } from "@/app/(dashboard)/users/components/InviteUsersModal";
import { ManageUserModal, type ManageUserModalProps } from "@/app/(dashboard)/users/components/ManageUserModal";
import { ConfirmationModalProps } from "@zorgo/universal";
import { cn } from "@/lib/utils";

interface RuleModalProps {
    modificationType?: "item" | "variant" | "category";
    parentName?: string;
    parentId?: number;
    rule?: Rule;
}

interface PromoMessageModalProps {
    message: MessageResult;
}

const LIGHT_MODAL_TYPES = new Set<string>([]);

const MODAL_COMPONENTS: Record<string, React.ComponentType<any>> = {
    ITEM_MODAL: ItemModal,
    ITEM_VARIANT_MODAL: ItemVariantModal,
    RULE_MODAL: RuleModal,
    CATEGORY_MODAL: CategoryModal,
    PROMOTION_MODAL: PromotionModal,
    BLAST_MODAL: BlastModal,
    PROMO_MESSAGE_MODAL: PromoMessageModal,
    COMPONENT_DEFINITION_MODAL: ComponentDefinitionModal,
    COMPONENT_STOCK_MODAL: ComponentStockModal,
    ADD_COMPONENT_MODAL: AddComponentModal,
    INGREDIENT_MODAL: IngredientModal,
    ADD_INGREDIENT_MODAL: AddIngredientModal,
    LOCATION_MODAL: LocationModal,
    CONFIRMATION_MODAL: ConfirmationModal,
    ORDER_PREVIEW_MODAL: OrderPreviewModal,
    SKILL_CONFIG_MODAL: SkillConfigModal,
    SCALING_BEHAVIOR_MODAL: ScalingBehaviorModal,
    INVITE_USERS_MODAL: InviteUsersModal,
    MANAGE_USER_MODAL: ManageUserModal,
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

export function openBlastModal() {
    useModalStore.getState().openModal({
        type: "BLAST_MODAL",
        props: {},
    });
}

export function openPromoMessageModal(message: MessageResult) {
    useModalStore.getState().openModal({
        type: "PROMO_MESSAGE_MODAL",
        props: { message } as PromoMessageModalProps,
    });
}

export function openComponentModal(component?: Component) {
    useModalStore.getState().openModal({
        type: "COMPONENT_DEFINITION_MODAL",
        props: { component },
    });
}

export function openComponentStockModal(component: Component) {
    useModalStore.getState().openModal({
        type: "COMPONENT_STOCK_MODAL",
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

export function openAddComponentModal(opts?: { prepAheadOnly?: boolean }) {
	useModalStore.getState().openModal({
		type: "ADD_COMPONENT_MODAL",
		props: opts ?? {},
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

export function openSkillConfigModal(skillId: string, skillName: string) {
    useModalStore.getState().openModal({
        type: "SKILL_CONFIG_MODAL",
        props: { skillId, skillName },
    });
}

export function openScalingBehaviorModal(props: ScalingBehaviorModalProps) {
    useModalStore.getState().openModal({
        type: "SCALING_BEHAVIOR_MODAL",
        props,
        displayStyle: "dialog",
    });
}

export function openInviteUsersModal(props: InviteUsersModalProps) {
    useModalStore.getState().openModal({
        type: "INVITE_USERS_MODAL",
        props,
    });
}

export function openManageUserModal(props: ManageUserModalProps) {
    useModalStore.getState().openModal({
        type: "MANAGE_USER_MODAL",
        props,
    });
}

export function ModalMounter() {
    const stack = useModalStore((state) => state.stack);
    const close = useModalStore((state) => state.close);
    const goBack = useModalStore((state) => state.goBack);

    // Backdrop clicks and Escape land here, which is the only place a modal holding
    // unsaved edits can be asked about first — it flags itself via useUnsavedGuard.
    const requestClose = () => {
        const open = useModalStore.getState().stack;
        if (open[open.length - 1]?.type === "CONFIRMATION_MODAL") return goBack();
        if (!open.some((modal) => modal.workingData?.dirty)) return close();

        useModalStore.getState().openModal({
            type: "CONFIRMATION_MODAL",
            // "dialog" is what tells goBack to leave the parent's workingData alone —
            // otherwise Keep editing clears the dirty flag it just asked about.
            displayStyle: "dialog",
            props: {
                header: "Discard your changes?",
                description: "Nothing here has been saved yet.",
                confirm: { text: "Discard", variant: "destructive", handle: close },
                reject: { text: "Keep editing" },
            } satisfies ConfirmationModalProps,
        });
    };

    const isOpen = stack.length > 0;
    const currentModal = stack[stack.length - 1];
    const isSheet = currentModal?.displayStyle === "sheet";
    const isLightModal =
        currentModal?.type != null && LIGHT_MODAL_TYPES.has(currentModal.type);

    if (!isOpen) return null;

    return (
        <Transition appear show={isOpen} as={Fragment}>
            <Dialog
                as="div"
                className="flex flex-col relative z-50"
                onClose={requestClose}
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
                                "max-h-[90vh] flex flex-col w-full max-w-[calc(100vw-2rem)] transform rounded-2xl p-4 sm:p-8 lg:px-12 text-left shadow-lg transition-all overflow-hidden",
                                isSheet ? "sm:max-w-5xl" : "sm:max-w-3xl",
                                isLightModal
                                    ? "bg-card text-card-foreground"
                                    : "bg-primaryBg text-white border-2 border-faintWhite",
                            )}
                        >
                            {/* Everything under the top modal stays mounted, just hidden:
                                a nested modal must not throw away the in-progress edits
                                it was opened to ask about. */}
                            {stack.map((modal, index) => {
                                const Component = MODAL_COMPONENTS[modal.type];
                                if (!Component) return null;
                                return (
                                    <div
                                        key={index}
                                        className={
                                            index === stack.length - 1
                                                ? "contents"
                                                : "hidden"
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
