import { View, Text, Pressable, StyleSheet } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import RuleSelectionModal from "./modals/RuleComponentsModal";
import PromoChangeModal from "./modals/PromoChangeModal";
import { ItemVariant, Customer, Promotion } from "@zorgo/universal/interfaces";
import ReceiptPreviewModal from "./modals/ReceiptPreviewModal";
import CustomAmountInputModal from "./modals/CustomAmountInputModal";
import PhoneInputModal from "./modals/PhoneInputModal";
import NameInputModal from "./modals/NameInputModal";
import { ReceiptStore } from "@zorgo/universal";
import BackButton from "./BackButton";

const MODAL_CONFIG: Record<
    string,
    { title: string; Component: React.ComponentType<any> }
> = {
    RULE_SELECTION_MODAL: {
        title: "Any modifications?",
        Component: RuleSelectionModal,
    },
    RECEIPT_PREVIEW_MODAL: {
        title: "Receipt Preview",
        Component: ReceiptPreviewModal,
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
    PROMO_CHANGE_MODAL: {
        title: "Promotion available",
        Component: PromoChangeModal,
    },
};

export function openVariantSelectionModal(baseItemId: number) {
    useModalStore.getState().openModal({
        // Variant selection is now handled as the first "rule" inside RULE_SELECTION_MODAL.
        type: "RULE_SELECTION_MODAL",
        props: { baseItemId },
    });
}

export function openRuleSelectionModal(variant: ItemVariant) {
    useModalStore.getState().openModal({
        type: "RULE_SELECTION_MODAL",
        // Back-compat entry point: modal will render variant as the first rule.
        // baseItemId is optional in the modal now (it can infer variants from menu when provided).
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
        props: {
            variant,
            baseItemId,
            editMode: true,
            editIndex,
            existingItem,
        },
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

export function openNameInputModal(
    phone: string,
    onComplete: (customer: Customer) => void,
) {
    useModalStore.getState().openModal({
        type: "NAME_INPUT_MODAL",
        props: { phone, onComplete },
    });
}

export function openPromoChangeModal(promotion: Promotion) {
    useModalStore.getState().openModal({
        type: "PROMO_CHANGE_MODAL",
        props: { promotion },
    });
}

export function ModalMounter() {
    const stack = useModalStore((state) => state.stack);
    const close = useModalStore((state) => state.close);

    const isOpen = stack.length > 0;
    const currentModal = stack[stack.length - 1];
    const config = currentModal ? MODAL_CONFIG[currentModal.type] : null;
    const Component = config ? config.Component : null;

    if (!isOpen) return null;
    if (!currentModal || !Component || !config) return null;

    return (
        <View style={styles.container} className="bg-primaryBg">
            <BackButton onPress={close} />
            <Component {...currentModal.props} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9999,
        elevation: 999,
    },
    backdrop: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0,0,0,0.35)",
    },
    modalCard: {
        margin: 24,
        height: "80%",
        backgroundColor: "white",
        borderRadius: 18,
        padding: 18,
        flexDirection: "column",
    },
    headerContainer: {
        flex: 1,
        justifyContent: "center",
        paddingLeft: "5%",
        backgroundColor: "white",
    },
    headerText: {
        fontSize: 48,
        fontWeight: 700,
        color: "rgb(75,75,100)",
    },
    contentContainer: {
        gap: 24,
        flex: 5,
        backgroundColor: "white",
        paddingLeft: "5%",
        paddingRight: "5%",
    },
});
