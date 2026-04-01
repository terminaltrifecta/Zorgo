import { useCallback, useState } from "react";
import { Href, router } from "expo-router";
import { CartStore } from "@zorgo/universal";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { openPhoneInputModal } from "../components/ModalMounter";

export function usePosOrderActions() {
    const cart = CartStore((state) => state.workingOrder);
    const createPosOrder = useOrderStore((state) => state.createPosOrder);
    const closeModal = useModalStore((state) => state.close);

    const [isCreatingOrder, setIsCreatingOrder] = useState(false);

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
        if (cart.items.length === 0) return;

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
    }, [cart.items.length, closeModal, proceedToAddOrder]);

    const handleAddOrderAndPay = useCallback(async () => {
        if (cart.items.length === 0) {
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
    }, [cart.items.length, closeModal, proceedToPayment]);

    return {
        isCreatingOrder,
        // Alias so call sites can use either name.
        isCreateOrder: isCreatingOrder,
        handleAddOrder,
        handleAddOrderAndPay,
    };
}
