import { useCallback, useState } from "react";
import { Href, router } from "expo-router";
import { CartStore } from "@zorgo/universal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import type {
    OrderModifyCommitResponse,
    OrderModifyPaymentAction,
    OrderModifyPreviewResponse,
} from "@zorgo/universal";
import { openPhoneInputModal } from "../components/ModalMounter";

export function usePosOrderActions() {
    const itemCount = CartStore((state) => state.workingOrder.items.length);
    const createPosOrder = useOrderStore((state) => state.createPosOrder);
    const previewPosOrderModification = useOrderStore(
        (state) => state.previewPosOrderModification,
    );
    const commitPosOrderModification = useOrderStore(
        (state) => state.commitPosOrderModification,
    );
    const closeModal = useModalStore((state) => state.close);

    const [isCreatingOrder, setIsCreatingOrder] = useState(false);
    const [isSavingModification, setIsSavingModification] = useState(false);

    const proceedToAddOrder = useCallback(async () => {
        setIsCreatingOrder(true);
        try {
            await createPosOrder();
            CartStore.getState().resetOrder();
            router.push("/");
        } catch (error) {
            console.error("Failed to create order:", error);
        } finally {
            setIsCreatingOrder(false);
        }
    }, [createPosOrder]);

    const proceedToPayment = useCallback(async () => {
        setIsCreatingOrder(true);
        try {
            const orderId = await createPosOrder();
            router.push(`/payment?orderId=${orderId}` as Href);
        } catch (error) {
            console.error("Failed to create order:", error);
        } finally {
            setIsCreatingOrder(false);
        }
    }, [createPosOrder]);

    const handleAddOrder = useCallback(async () => {
        if (itemCount === 0) return;

        const currentCustomer = CartStore.getState().workingOrder.customer;
        if (!currentCustomer?.first_name && !currentCustomer?.customer_id) {
            openPhoneInputModal(
                (c) => {
                    CartStore.getState().setCustomer(c);
                    closeModal();
                    proceedToAddOrder();
                },
                () => {
                    closeModal();
                    proceedToAddOrder();
                },
            );
            return;
        }

        proceedToAddOrder();
    }, [itemCount, closeModal, proceedToAddOrder]);

    const handleAddOrderAndPay = useCallback(async () => {
        if (itemCount === 0) {
            console.warn(
                "[zorgo_pos] no items in cart... cannot proceed to payment",
            );
            return;
        }

        const currentCustomer = CartStore.getState().workingOrder.customer;
        if (!currentCustomer?.first_name && !currentCustomer?.customer_id) {
            openPhoneInputModal(
                (c) => {
                    CartStore.getState().setCustomer(c);
                    closeModal();
                    proceedToPayment();
                },
                () => {
                    closeModal();
                    proceedToPayment();
                },
            );
            return;
        }

        proceedToPayment();
    }, [itemCount, closeModal, proceedToPayment]);

    const previewModifiedOrder = useCallback(async (): Promise<OrderModifyPreviewResponse> => {
        setIsSavingModification(true);
        try {
            return await previewPosOrderModification();
        } finally {
            setIsSavingModification(false);
        }
    }, [previewPosOrderModification]);

    const saveModifiedOrder = useCallback(
        async (
            confirmedPaymentImpact: OrderModifyPaymentAction,
        ): Promise<OrderModifyCommitResponse> => {
            setIsSavingModification(true);
            try {
                return await commitPosOrderModification(confirmedPaymentImpact);
            } finally {
                setIsSavingModification(false);
            }
        },
        [commitPosOrderModification],
    );

    return {
        isCreatingOrder,
        isSavingModification,
        // Alias so call sites can use either name.
        isCreateOrder: isCreatingOrder,
        handleAddOrder,
        handleAddOrderAndPay,
        previewModifiedOrder,
        saveModifiedOrder,
    };
}
