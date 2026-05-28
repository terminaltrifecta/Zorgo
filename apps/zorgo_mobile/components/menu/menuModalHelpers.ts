import type { Rule } from "@zorgo/universal/interfaces";
import { useModalStore } from "@zorgo/universal/store/ModalStore";

interface RuleModalProps {
    modificationType?: "item" | "variant" | "category";
    parentName?: string;
    parentId?: number;
    rule?: Rule;
}

export function openItemModal(itemId?: number, categoryId?: number) {
    useModalStore.getState().openModal({
        type: "ITEM_MODAL",
        props: { itemId, categoryId },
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
