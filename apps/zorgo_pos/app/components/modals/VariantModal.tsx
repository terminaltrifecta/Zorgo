import type { ItemVariant } from "@zorgo/universal/interfaces";
import { View, Text, StyleSheet } from "react-native";
import { useEffect, useState } from "react";
import { useGetMenu } from "@zorgo/universal";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";

/**
 * VariantModal (POS)
 *
 * This is a "modal state" component meant to be rendered inside `ModalMounter`.
 * It should only render the *content* of the modal card (ModalMounter owns backdrop/card/header).
 *
 * It demonstrates:
 * - Reading data from menu based on `baseItemId`
 * - Persisting selection in `ModalStore` workingData
 * - Navigating forward by pushing a new modal onto the stack
 */

interface VariantModalWorkingData {
    baseItemId: number;
    selectedVariant: ItemVariant | null;
}

interface VariantModalProps {
    baseItemId: number;
}

export default function VariantModal({ baseItemId }: VariantModalProps) {
    const { getWorkingData, setWorkingData, openModal } = useModalStore();

    // Restore prior selection (if user navigates away and comes back)
    const savedData = getWorkingData() as VariantModalWorkingData | undefined;

    const variants = useGetMenu()
        .filter((item) => item.base_item_id === baseItemId)
        .flatMap((item) => item.variants);

    const [selectedVariant, setSelectedVariant] = useState<ItemVariant | null>(
        savedData?.baseItemId === baseItemId ? savedData.selectedVariant : null
    );

    useEffect(() => {
        setWorkingData({
            baseItemId,
            selectedVariant,
        } satisfies VariantModalWorkingData);
    }, [baseItemId, selectedVariant, setWorkingData]);

    useEffect(() => {
        // Proceed to rule selection if there exists only one variant.
        if (variants.length === 1) {
            openModal({
                type: "RULE_SELECTION_MODAL",
                props: { baseItemId, variant: variants[0] },
            });
        }
    }, [baseItemId, openModal, variants]);

    const handleVariantSelect = (variant: ItemVariant) => {
        setSelectedVariant(variant);
        openModal({
            type: "RULE_SELECTION_MODAL",
            props: {
                baseItemId,
                variant,
            },
        });
    };

    return (
        <View style={styles.variantContainer}>
            {variants.map((variant) => (
                <AnimatedButton
                    key={variant.item_id}
                    style={[
                        styles.variantInner,
                        selectedVariant?.item_id === variant.item_id && styles.variantSelected,
                    ]}
                    onPress={() => handleVariantSelect(variant)}
                >
                    <Text style={styles.contentText}>{variant.name}</Text>
                    <Text style={styles.priceText}>
                        ${(variant.price / 100).toFixed(2)}
                    </Text>
                </AnimatedButton>
            ))}
        </View>
    );
}

const shadow = {
    shadowColor: "rgb(0, 0, 0)",
    elevation: 10,
}

const styles = StyleSheet.create({
    variantContainer: {
        marginTop: "5%",
        flex: 1,
        flexDirection: "column",
        gap: 24,
        height: "40%",
        alignContent: "center",
    },
    variantInner: {
        flex: 1,
        backgroundColor: "white",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 12,
        ...shadow,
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

