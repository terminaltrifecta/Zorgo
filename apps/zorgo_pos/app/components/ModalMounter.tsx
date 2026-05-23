import { View, Pressable, StyleSheet } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import RuleSelectionModal from "./modals/RuleComponentsModal";
import ConfirmationModal, { ConfirmationModalProps } from "./modals/ConfirmationModal";
import PromoCatalogModal, { PromoCatalogModalProps } from "./modals/PromoCatalogModal";
import { ItemVariant, Customer, Promotion } from "@zorgo/universal/interfaces";
import Receipt from "@zorgo/native/components/Receipt";
import CustomAmountInputModal from "./modals/CustomAmountInputModal";
import PhoneInputModal from "./modals/PhoneInputModal";
import NameInputModal from "./modals/NameInputModal";
import NewOrderModal from "./modals/NewOrderModal";
import { CartStore, ReceiptStore, calculatePromoDiscount } from "@zorgo/universal";
import BackButton from "./BackButton";
import { OrderInfoContent, RefundContent } from "./modals/OrderInfoModal";
import { Order } from "@zorgo";

interface ModalConfig {
    title?: string;
    Component: React.ComponentType<any>;
    /** When true the dialog card auto-sizes to content instead of filling 80% of the screen. */
    compact?: true;
}

const MODAL_CONFIG: Record<string, ModalConfig> = {
    RULE_SELECTION_MODAL: {
        title: "Any modifications?",
        Component: RuleSelectionModal,
    },

    CUSTOM_AMOUNT_MODAL: {
        title: "Enter Amount",
        Component: CustomAmountInputModal,
    },
    PHONE_INPUT_MODAL: {
        title: "Customer Phone",
        Component: PhoneInputModal,
    },
    NAME_INPUT_MODAL: {
        title: "Customer Name",
        Component: NameInputModal,
    },
    ORDER_INFO: {
        Component: OrderInfoContent,
    },
    ORDER_REFUND: {
        Component: RefundContent,
    },
    NEW_ORDER_MODAL: {
        Component: NewOrderModal,
    },
    CONFIRMATION_MODAL: {
        Component: ConfirmationModal,
        compact: true,
    },
    PROMO_CATALOG_MODAL: {
        title: "Select Promotion",
        Component: PromoCatalogModal,
    },
};

// ── Openers ───────────────────────────────────────────────────────────────────

export function openVariantSelectionModal(baseItemId: number) {
    useModalStore.getState().openModal({
        type: "RULE_SELECTION_MODAL",
        props: { baseItemId },
    });
}

export function openRuleSelectionModal(variant: ItemVariant) {
    useModalStore.getState().openModal({
        type: "RULE_SELECTION_MODAL",
        props: { variant },
    });
}

export function openEditItemModal(
    variant: ItemVariant,
    baseItemId: number,
    existingItem: import("@zorgo/universal/interfaces").OrderItem,
    editIndex: number,
) {
    useModalStore.getState().openModal({
        type: "RULE_SELECTION_MODAL",
        props: { variant, baseItemId, editMode: true, editIndex, existingItem },
    });
}

export function openReceiptPreviewModal() {
    useModalStore.getState().openModal({
        type: "RECEIPT_PREVIEW_MODAL",
        props: {},
    });
}

export function openCustomAmountModal(
    onConfirm: (amount: number) => void,
    placeholder?: string,
) {
    useModalStore.getState().openModal({
        type: "CUSTOM_AMOUNT_MODAL",
        props: { onConfirm, placeholder },
    });
}

export function openPhoneInputModal(
    onComplete: (customer: Customer) => void,
    onClose?: () => void,
) {
    useModalStore.getState().openModal({
        type: "PHONE_INPUT_MODAL",
        props: { onComplete, onClose },
    });
}

export function openNewOrderModal(
    onConfirm: () => void,
    options?: {
        title?: string;
        flashIntervalMs?: number;
    },
) {
    useModalStore.getState().openModal({
        type: "NEW_ORDER_MODAL",
        props: { onConfirm, ...options },
    });
}

export function openNameInputModal(
    phone: string,
    onComplete: (customer: Customer) => void,
) {
    useModalStore.getState().openModal({
        type: "NAME_INPUT_MODAL",
        props: { phone, onComplete },
    });
}

export function openConfirmationModal(props: ConfirmationModalProps) {
    useModalStore.getState().openModal({
        type: "CONFIRMATION_MODAL",
        props,
        displayStyle: "dialog",
    });
}

export function openPromoCatalogModal(props: PromoCatalogModalProps) {
    useModalStore.getState().openModal({
        type: "PROMO_CATALOG_MODAL",
        props,
        displayStyle: "dialog",
    });
}

export function openPromoChangeModal(promotion: Promotion) {
    const savingsCents = calculatePromoDiscount(
        promotion,
        CartStore.getState().workingOrder,
        new Date(),
    );
    const current = CartStore.getState().selectedPromotion;

    openConfirmationModal({
        header: "Better offer available",
        subtitle: promotion.name,
        description: current ? `Replaces: ${current.name}` : undefined,
        badge: savingsCents > 0 ? `Save $${(savingsCents / 100).toFixed(2)}` : undefined,
        buttonLayout: "column",
        confirmText: "Apply promotion",
        rejectText: "No thanks",
        onConfirm: () => {
            CartStore.getState().applyOrderPromotion(promotion);
        },
        onReject: () => {
            if (promotion.id != null) {
                CartStore.getState().dismissPromo(promotion.id);
            }
        },
    });
}

export function openOrderInfoModal(order: Order) {
    useModalStore.getState().openModal({
        type: "ORDER_INFO",
        props: { order },
        displayStyle: "dialog",
    });
}

// ── Renderer ──────────────────────────────────────────────────────────────────

export function ModalMounter() {
    const stack = useModalStore((state) => state.stack);
    const close = useModalStore((state) => state.close);

    const isOpen = stack.length > 0;
    const currentModal = stack[stack.length - 1];
    const config = currentModal ? MODAL_CONFIG[currentModal.type] : null;
    const Component = config ? config.Component : null;

    if (!isOpen || !currentModal || !Component || !config) return null;

    if (currentModal.displayStyle === "dialog") {
        const cardStyle = config.compact ? styles.compactDialogCard : styles.dialogCard;
        const handleBackdropPress = () => {
            currentModal.props?.onReject?.();
            close();
        };
        return (
            <View style={styles.dialogOverlay}>
                <Pressable style={StyleSheet.absoluteFill} onPress={handleBackdropPress} />
                <Pressable
                    className="bg-darkerBg rounded-2xl border-2 border-[rgba(255,255,255,0.25)] overflow-hidden"
                    style={cardStyle}
                    onPress={(e) => e.stopPropagation()}>
                    <Component {...currentModal.props} />
                </Pressable>
            </View>
        );
    }

    return (
        <View style={styles.fullscreen} className="bg-primaryBg">
            <BackButton onPress={close} />
            <Component {...currentModal.props} />
        </View>
    );
}

const styles = StyleSheet.create({
    fullscreen: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9999,
        elevation: 999,
    },
    dialogOverlay: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9999,
        elevation: 999,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "rgba(0,0,0,0.6)",
    },
    dialogCard: {
        width: "80%",
        height: "80%",
    },
    compactDialogCard: {
        width: "80%",
        maxWidth: 480,
    },
});
