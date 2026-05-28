import { useCallback, useState } from "react";
import { Href, router } from "expo-router";
import { CartStore, API_BASE_URL } from "@zorgo/universal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import type { Order } from "@zorgo/universal";
import { getAuthHeaders } from "@zorgo/universal/utils/misc";
import { openPhoneInputModal } from "../components/ModalMounter";

export function usePosOrderActions() {
    const itemCount = CartStore((state) => state.workingOrder.items.length);
    const createPosOrder = useOrderStore((state) => state.createPosOrder);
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

    const saveModifiedOrder = useCallback(
        async (): Promise<{ order: Order; diff: Order }> => {
            setIsSavingModification(true);
            try {
                return await commitPosOrderModification();
            } finally {
                setIsSavingModification(false);
            }
        },
        [commitPosOrderModification],
    );

    const refundOvercharge = useCallback(async (orderId: number): Promise<void> => {
        const headers = await getAuthHeaders();
        const response = await fetch(`${API_BASE_URL}/refund`, {
            method: "POST",
            headers,
            body: JSON.stringify({ orderId, type: "overcharge" }),
        });
        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || `Server error: ${response.status}`);
        }
    }, []);

    return {
        isCreatingOrder,
        isSavingModification,
        isCreateOrder: isCreatingOrder,
        handleAddOrder,
        handleAddOrderAndPay,
        saveModifiedOrder,
        refundOvercharge,
    };
}
