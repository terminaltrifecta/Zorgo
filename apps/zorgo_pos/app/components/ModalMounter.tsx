import { View, Text, Pressable, StyleSheet } from "react-native";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import VariantModal from "./modals/VariantModal";
import RuleSelectionModal from "./modals/EmptyNextModal";
import { ItemVariant } from "@zorgo/universal/interfaces";

/**
 * POS ModalMounter
 *
 * Same concept as web `apps/zorgo_site/components/ModalMounter.tsx`:
 * - Read the ModalStore stack
 * - Render the top modal based on `type`
 * - Pass `props` into that modal component
 *
 * IMPORTANT:
 * Modal components should render *only* the inner content area.
 * ModalMounter owns the backdrop + modal card frame.
 */

const MODAL_CONFIG: Record<
    string,
    { title: string; Component: React.ComponentType<any> }
> = {
    VARIANT_SELECTION_MODAL: { title: "Which Variant?", Component: VariantModal },
    EMPTY_NEXT_MODAL: { title: "Next Modal", Component: RuleSelectionModal },
    // RULE_SELECTION_MODAL: { title: "Customize", Component: RuleSelectionModal },
};

export function openVariantSelectionModal(baseItemId: number) {
    useModalStore.getState().openModal({
        type: "VARIANT_SELECTION_MODAL",
        props: { baseItemId },
    });
}

export function openRuleSelectionModal(variant: ItemVariant) {
    useModalStore.getState().openModal({
        type: "RULE_SELECTION_MODAL",
        props: { variant },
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
        <View
            style={styles.container}
        >
            {/* Backdrop: clicking outside the modal will close it */}
            <Pressable
                style={styles.backdrop}
                onPress={close}
            />

            {/* Modal card */}
            <View
                style={styles.modalCard}
            >

                <View style={styles.headerContainer}>
                    {/* Header title is determined by modal type (like the web ModalMounter) */}
                    <Text style={styles.headerText}>{config.title}</Text>
                </View>
                <View style={styles.contentContainer}>
                    <Component {...currentModal.props} />
                </View>

            </View>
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
        backgroundColor: "red",
    },
    headerText: {
        fontSize: 48,
        fontWeight: 700,
        color: "rgb(75,75,100)",
    },
    // Style for showing the selected variant in the header
    selectedText: {
        fontSize: 24,
        fontWeight: 600,
        color: "rgb(100,100,120)",
        marginTop: 8,
    },
    contentContainer: {
        gap: 24,
        flex: 3,
        backgroundColor: "white",
        paddingLeft: "5%",
        paddingRight: "5%",
    },
    variantContainer: {
        marginTop: "5%",
        flex: 1,
        flexDirection: "row",
        gap: 24,
        height: "40%",
    },
    variantInner: {
        flex: 1,
        backgroundColor: "blue",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
        height: "100%",
    },
    // Visual indicator for the selected variant (e.g., border or different background)
    variantSelected: {
        borderWidth: 4,
        borderColor: "rgb(34, 197, 94)", // Green border for selected item
        backgroundColor: "rgb(59, 130, 246)", // Slightly different shade when selected
    },
    contentText: {
        fontSize: 24,
        fontWeight: 700,
        color: "rgb(0, 0, 0)",
    },
    // Style for displaying price information
    priceText: {
        fontSize: 18,
        fontWeight: 600,
        color: "rgb(50, 50, 50)",
        marginTop: 4,
    },


})

