import type { ItemVariant } from "@zorgo/universal/interfaces";
import { View, Text, StyleSheet } from "react-native";
import { useEffect, useMemo, useState } from "react";
import { useGetMenu } from "@zorgo/universal";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import AnimatedButton from "../AnimatedButton";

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
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b1e4efb9-6dfb-45b4-ba47-7002b16a06b5', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: 'debug-session', runId: 'run1', hypothesisId: 'A', location: 'VariantModal.tsx:render', message: 'VariantModal render', data: { baseItemId }, timestamp: Date.now() }) }).catch(() => { });
    // #endregion

    const { getWorkingData, setWorkingData, openModal } = useModalStore();

    // Restore prior selection (if user navigates away and comes back)
    const savedData = getWorkingData() as VariantModalWorkingData | undefined;
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b1e4efb9-6dfb-45b4-ba47-7002b16a06b5', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: 'debug-session', runId: 'run1', hypothesisId: 'A', location: 'VariantModal.tsx:savedData', message: 'VariantModal savedData snapshot', data: { hasSavedData: !!savedData, savedBaseItemId: savedData?.baseItemId, hasSelected: !!savedData?.selectedVariant }, timestamp: Date.now() }) }).catch(() => { });
    // #endregion

    const [selectedVariant, setSelectedVariant] = useState<ItemVariant | null>(
        savedData?.baseItemId === baseItemId ? savedData.selectedVariant : null
    );

    // Persist selection in this modal's workingData
    useEffect(() => {
        setWorkingData({
            baseItemId,
            selectedVariant,
        } satisfies VariantModalWorkingData);
    }, [baseItemId, selectedVariant, setWorkingData]);

    // Load variants for this base item from the menu
    const variants = useGetMenu()
        .filter((item) => item.base_item_id === baseItemId)
        .flatMap((item) => item.variants);

    const handleVariantSelect = (variant: ItemVariant) => {
        setSelectedVariant(variant);

        // Pass the full variant object in props so the next modal has access to it
        // This follows the same pattern as zorgo_site where data is passed explicitly through props
        openModal({
            type: "EMPTY_NEXT_MODAL",
            props: {
                baseItemId,
                variant, // Pass the full variant object, not just the ID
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

