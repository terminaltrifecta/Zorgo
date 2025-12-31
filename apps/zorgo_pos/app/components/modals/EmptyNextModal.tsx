import type React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import AnimatedButton from "../AnimatedButton";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { Rule } from "@zorgo/universal/interfaces";
import { ItemVariant, Component } from "@zorgo/universal/interfaces";




/**
 * EmptyNextModal
 *
 * This is a minimal example "next modal screen" that proves navigation works:
 * VariantModal -> (openModal) -> EmptyNextModal
 *
 * Demonstrates two ways to access data from the previous modal:
 * 1. Through props (explicit, preferred) - variant is passed directly
 * 2. Through previous modal's workingData (fallback) - access stack[stack.length - 2]
 */

interface EmptyNextModalProps {
    baseItemId: number;
    variant?: ItemVariant; // Optional: can also be accessed from previous modal's workingData
}

interface VariantModalWorkingData {
    baseItemId: number;
    selectedVariant: ItemVariant | null;
}

export default function RuleSelectionModal({ variant: variantFromProps, baseItemId }: EmptyNextModalProps) {
    const goBack = useModalStore((s) => s.goBack);
    const close = useModalStore((s) => s.close);
    const stack = useModalStore((s) => s.stack);

    // Pattern 1: Use variant from props (explicit, preferred)
    // Pattern 2: Fallback to previous modal's workingData if not in props
    // This follows the same pattern as zorgo_site modals
    const variant = variantFromProps ?? (() => {
        // Access the previous modal's workingData from the stack
        // stack.length - 2 because:
        // - stack.length - 1 is the current modal (EmptyNextModal)
        // - stack.length - 2 is the previous modal (VariantModal)
        if (stack.length >= 2) {
            const previousModal = stack[stack.length - 2];
            const previousWorkingData = previousModal?.workingData as VariantModalWorkingData | undefined;
            return previousWorkingData?.selectedVariant ?? null;
        }
        return null;
    })();

    if (!variant) {
        return (
            <View style={styles.rulesList}>
                <Text style={styles.subtitle}>No variant selected</Text>
            </View>
        );
    }

    const ruleForThisVariant = variant.rules ?? [];
    console.log("[RULE SELECTION MODAL] ruleForThisVariant", ruleForThisVariant.length);

    return (
        <ScrollView
            style={styles.scrollContainer}
            contentContainerStyle={styles.rulesList}
            showsVerticalScrollIndicator={true}
        >
            {ruleForThisVariant.map((rule) => (
                <RuleBox key={rule.rule_id} rule={rule} />
            ))}

        </ScrollView>
    );
}

type GridButton = {
    key: string;
    label: string;
    onPress?: () => void;
};

// should take in a rule and render all items and components
export function RuleBox({ rule }: { rule: Rule }) {
    const itemButtons: GridButton[] = (rule.items ?? []).map((item) => ({
        key: `item:${item.item_id}`,
        label: item.name,
        onPress: () => {
            console.log("[RULE SELECTION MODAL] pressed item", item.item_id, item.name);
        },
    }));

    const componentButtons: GridButton[] = (rule.components ?? []).map((component) => ({
        key: `component:${component.component_id}`,
        label: component.name,
        onPress: () => {
            console.log("[RULE SELECTION MODAL] pressed component", component.component_id, component.name);
        },
    }));

    return (
        <View style={styles.ruleCard}>
            <Text style={styles.header}>{rule.group_name}</Text>

            {(itemButtons.length > 0 || componentButtons.length > 0) ? (
                <View style={styles.childrenContainer}>
                    {itemButtons.length > 0 ? (
                        <ButtonGrid buttons={itemButtons} />
                    ) : null}

                    {componentButtons.length > 0 ? (
                        <ButtonGrid buttons={componentButtons} />
                    ) : null}
                </View>
            ) : (
                <Text style={styles.emptyText}>No items/components for this rule.</Text>
            )}
        </View>
    )
}

export function RuleOrComponentGrid({ rule, defaultComponents }: { rule: Rule, defaultComponents: Component[] }) {
    return (
        <View style={styles.ruleCard}>
            <Text style={styles.header}>{rule.group_name}</Text>

            {(itemButtons.length > 0 || componentButtons.length > 0) ? (
                <View style={styles.childrenContainer}>
                    {itemButtons.length > 0 ? (
                        <ButtonGrid buttons={itemButtons} />
                    ) : null}

                    {componentButtons.length > 0 ? (
                        <ButtonGrid buttons={componentButtons} />
                    ) : null}
                </View>
            ) : (
                <Text style={styles.emptyText}>No items/components for this rule.</Text>
            )}
        </View>
    )
}

export function ButtonGrid({ buttons }: { buttons: GridButton[] }) {
    return (
        <View style={styles.grid}>
            {buttons.map((b) => (
                <View key={b.key} style={styles.gridCell}>
                    <AnimatedButton
                        style={styles.gridButton}
                        onPress={b.onPress ?? (() => { })}
                    >
                        <Text style={styles.gridButtonText} numberOfLines={2}>
                            {b.label}
                        </Text>
                    </AnimatedButton>
                </View>
            ))}
        </View>
    )
}

const shadow = {
    shadowColor: "rgb(0, 0, 0)",
    elevation: 10,
};

const styles = StyleSheet.create({
    scrollContainer: {
        flex: 1,
    },
    // Ensures multiple rules render vertically stacked.
    rulesList: {
        flexDirection: "column",
        paddingTop: 24,
        paddingHorizontal: 12,
        paddingBottom: 24,
    },
    title: {
        fontSize: 36,
        fontWeight: "800",
        color: "rgb(40,40,60)",
    },
    subtitle: {
        fontSize: 24,
        fontWeight: "600",
        color: "rgb(0, 0, 0)",
    },
    header: {
        fontSize: 30,
        fontWeight: "600",
        color: "rgb(0, 0, 0)",
    },
    ruleCard: {
        backgroundColor: "white",
        borderRadius: 12,
        padding: 12,
        marginBottom: 12,
    },
    childrenContainer: {
        marginTop: 12,
        backgroundColor: "red",
    },
    sectionLabel: {
        marginTop: 8,
        marginBottom: 8,
        fontSize: 18,
        fontWeight: "700",
        color: "rgb(0, 0, 0)",
    },
    emptyText: {
        marginTop: 8,
        fontSize: 16,
        fontWeight: "500",
        color: "rgb(75, 85, 99)",
    },
    row: {
        marginTop: 24,
        flexDirection: "row",
        gap: 12,
        backgroundColor: "blue"
    },
    secondary: {
        flex: 1,
        backgroundColor: "rgb(229, 231, 235)",
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 14,
        ...shadow,
    },
    secondaryText: {
        fontSize: 20,
        fontWeight: "800",
        color: "rgb(0, 0, 0)",
    },
    primary: {
        flex: 1,
        backgroundColor: "rgb(34, 197, 94)",
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 14,
        ...shadow,
    },
    primaryText: {
        fontSize: 20,
        fontWeight: "900",
        color: "black",
    },
    // 4-column grid: uses flexWrap and a fixed 25% cell width.
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
        backgroundColor: "green",
    },
    gridCell: {
        width: "25%",
        padding: 6,
    },
    gridButton: {
        width: "100%",
        paddingVertical: 12,
        paddingHorizontal: 8,
        borderRadius: 12,
        backgroundColor: "rgb(243, 244, 246)",
        alignItems: "center",
        justifyContent: "center",
        ...shadow,
    },
    gridButtonText: {
        fontSize: 14,
        fontWeight: "700",
        color: "rgb(0, 0, 0)",
        textAlign: "center",
    },
});


