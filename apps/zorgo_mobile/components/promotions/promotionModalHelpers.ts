import { useModalStore } from "@zorgo/universal/store/ModalStore";

export function openPromotionModal(promotionId?: number) {
    useModalStore.getState().openModal({
        type: "PROMOTION_MODAL",
        props: { promotionId },
    });
}
