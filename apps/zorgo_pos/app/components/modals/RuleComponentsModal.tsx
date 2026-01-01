import React, { useState, useEffect, useMemo } from "react";
import { View, Text, StyleSheet, ScrollView, TextInput } from "react-native";
import AnimatedButton from "../AnimatedButton";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { CartStore } from "@zorgo/universal";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import OptionButton from "./_components/OptionButton";
import { ItemVariant, OrderItem, OrderComponent, Component, Rule, RuleComponent, RuleItem } from "@zorgo/universal/interfaces";

interface RuleSelectionModalProps {
    baseItemId: number;
    variant?: ItemVariant;
    editMode?: boolean;
    editIndex?: number;
    existingItem?: OrderItem;
}

interface VariantModalWorkingData {
    baseItemId: number;
    selectedVariant: ItemVariant | null;
}

function createWorkingItem(variant: ItemVariant): OrderItem {
    return {
        item_id: variant.item_id,
        name: variant.name,
        quantity: 1,
        price: variant.price,
        components: (variant.components || []).map((c) => ({
            ...c,
            quantity_servings: c.servings_per_item ?? 1,
        })) as OrderComponent[],
        selections: [],
        comments: "",
    };
}

export default function RuleSelectionModal({
    variant: variantFromProps,
    baseItemId,
    editMode = false,
    editIndex,
    existingItem,
}: RuleSelectionModalProps) {
    const { goBack, close, stack, getWorkingData, setWorkingData } = useModalStore();
    const addItem = CartStore((s) => s.addItem);
    const updateItem = CartStore((s) => s.updateItem);

    // Get variant from props or previous modal
    const variant = variantFromProps ?? (() => {
        if (stack.length >= 2) {
            const prev = stack[stack.length - 2]?.workingData as VariantModalWorkingData | undefined;
            return prev?.selectedVariant ?? null;
        }
        return null;
    })();

    // initialize item into modal
    const savedItem = (getWorkingData() as { workingItem: OrderItem } | undefined)?.workingItem;
    const [workingItem, setWorkingItem] = useState<OrderItem | null>(() => {
        if (editMode && existingItem) return existingItem;
        if (savedItem) return savedItem;
        return variant ? createWorkingItem(variant) : null;
    });

    useEffect(() => {
        if (workingItem) setWorkingData({ workingItem });
    }, [workingItem, setWorkingData]);

    // stuff to display up at the top
    const price = useMemo(() => workingItem ? calculateItemPrice(workingItem) : 0, [workingItem]);

    const activeComponents = useMemo(() =>
        (workingItem?.components || [])
            .filter((c) => c.quantity_servings > 0)
            .map((c) => ({ id: c.id, name: c.name, isDefault: true })),
        [workingItem?.components]
    );

    // Selected rule options for display
    const selectedOptions = useMemo(() =>
        (workingItem?.selections || [])
            .flatMap((rs) => rs.selections.map((s) => ({ id: s.id, name: s.name, isDefault: false }))),
        [workingItem?.selections]
    );

    // Combined list for header
    const allComponents = useMemo(() =>
        [...activeComponents, ...selectedOptions].sort((a, b) => a.name.localeCompare(b.name)),
        [activeComponents, selectedOptions]
    );

    // Validation
    const isValid = useMemo(() => {
        if (!variant || !workingItem) return false;
        return (variant.rules ?? []).every((rule) => {
            if (rule.min_selection === 0) return true;
            const count = workingItem.selections
                ?.find((s) => s.rule_id === rule.rule_id)
                ?.selections.reduce((acc, s) => acc + s.quantity, 0) ?? 0;
            return count >= rule.min_selection;
        });
    }, [variant, workingItem]);

    // Handle rule selection (component or item)
    const handleRuleSelection = (
        rule: Rule,
        option: RuleComponent | RuleItem,
        type: "component" | "item"
    ) => {
        if (!workingItem) return;

        const id = type === "component"
            ? (option as RuleComponent).component_id
            : (option as RuleItem).item_id;

        const currentSelections = workingItem.selections ?? [];
        const existingRuleSelection = currentSelections.find(
            (s) => s.rule_id === rule.rule_id
        );

        // Check if already selected
        const isAlreadySelected = existingRuleSelection?.selections.some(
            (sel) => sel.id === id && sel.type === type
        );

        if (isAlreadySelected) {
            // Remove selection
            const updatedSelections = currentSelections
                .map((ruleSelection) =>
                    ruleSelection.rule_id === rule.rule_id
                        ? {
                            ...ruleSelection,
                            selections: ruleSelection.selections.filter(
                                (sel) => !(sel.id === id && sel.type === type)
                            ),
                        }
                        : ruleSelection
                )
                .filter((ruleSelection) => ruleSelection.selections.length > 0);

            setWorkingItem({ ...workingItem, selections: updatedSelections });
            return;
        }

        // Check max selection
        const currentCount = existingRuleSelection?.selections.reduce(
            (total, sel) => total + sel.quantity,
            0
        ) ?? 0;

        if (currentCount >= (rule.max_selection!)) {
            return;
        }

        // Add new selection
        const newSelection = {
            id,
            quantity: 1,
            type,
            upcharge: option.upcharge_price || 0,
            name: option.name,
        };

        if (existingRuleSelection) {
            // Add to existing rule selection
            const updatedSelections = currentSelections.map((ruleSelection) =>
                ruleSelection.rule_id === rule.rule_id
                    ? {
                        ...ruleSelection,
                        selections: [...ruleSelection.selections, newSelection],
                    }
                    : ruleSelection
            );
            setWorkingItem({ ...workingItem, selections: updatedSelections });
        } else {
            // Create new rule selection
            const newRuleSelection = {
                rule_id: rule.rule_id!,
                group_name: rule.group_name,
                selections: [newSelection],
            };
            setWorkingItem({
                ...workingItem,
                selections: [...currentSelections, newRuleSelection],
            });
        }
    };

    const handleAddToCart = () => {
        if (!workingItem || !isValid) return;
        editMode && editIndex !== undefined ? updateItem(workingItem, editIndex) : addItem(workingItem);
        close();
    };

    if (!variant || !workingItem) {
        close();
        return null;
    }

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerRow}>
                    <Text style={styles.variantName}>{variant.name}</Text>
                    <Text style={styles.price}>${(price / 100).toFixed(2)}</Text>
                </View>
                <Text style={styles.summary}>
                    {allComponents.map((c, i) => (
                        <Text key={`${c.id}-${c.isDefault}`} style={c.isDefault ? styles.defaultText : styles.selectedText}>
                            {c.name}{i < allComponents.length - 1 ? ", " : ""}
                        </Text>
                    ))}
                </Text>
            </View>

            {/* Content */}
            <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
                {/* Rules */}
                {(variant.rules ?? []).map((rule: Rule) => {
                    const ruleSelection = workingItem.selections?.find((s) => s.rule_id === rule.rule_id);
                    const totalSelected = ruleSelection?.selections.reduce((a, s) => a + s.quantity, 0) ?? 0;
                    const isRequired = rule.min_selection > 0;
                    const isSatisfied = totalSelected >= rule.min_selection;
                    const maxSel = rule.max_selection!

                    return (
                        <View key={rule.rule_id} style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <Text style={styles.sectionTitle}>{rule.group_name}</Text>
                                {isRequired && (
                                    <View style={[styles.badge, isSatisfied ? styles.badgeOk : styles.badgeReq]}>
                                        <Text style={styles.badgeText}>{rule.min_selection} Required</Text>
                                    </View>
                                )}
                            </View>
                            {maxSel > 1 && maxSel !== Infinity && (
                                <Text style={styles.sectionSub}>
                                    {totalSelected >= maxSel ? "Max Selected" : `Up to ${maxSel}`}
                                </Text>
                            )}
                            <View style={styles.grid}>
                                {(rule.components ?? []).map((comp) => {
                                    const sel = ruleSelection?.selections.find((s) => s.id === comp.component_id && s.type === "component");
                                    return (
                                        <OptionButton
                                            key={`comp-${comp.component_id}`}
                                            toggled={!!sel}
                                            type="ruleComponent"
                                            onPress={() => handleRuleSelection(rule, comp, "component")}
                                            ruleComponent={comp}
                                        />
                                    );
                                })}
                                {(rule.items ?? []).map((item) => {
                                    const sel = ruleSelection?.selections.find((s) => s.id === item.item_id && s.type === "item");
                                    return (
                                        <OptionButton
                                            key={`item-${item.item_id}`}
                                            toggled={!!sel}
                                            type="ruleItem"
                                            onPress={() => handleRuleSelection(rule, item, "item")}
                                            ruleItem={item}
                                        />
                                    );
                                })}
                            </View>
                        </View>
                    );
                })}

                {/* Default Ingredients */}
                {(variant.components ?? []).length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Default Ingredients</Text>
                        <View style={styles.grid}>
                            {(workingItem.components ?? []).map((comp) => {
                                const original = variant.components?.find((c) => c.id === comp.id) as Component;
                                const isActive = comp.quantity_servings > 0;
                                return (
                                    <OptionButton
                                        key={`default-${comp.id}`}
                                        toggled={isActive}
                                        type="component"
                                        onPress={() => {
                                            const originalQuantity = original?.servings_per_item ?? 1;
                                            setWorkingItem({
                                                ...workingItem,
                                                components: workingItem.components?.map((c) =>
                                                    c.id === comp.id
                                                        ? { ...c, quantity_servings: isActive ? 0 : originalQuantity }
                                                        : c
                                                ),
                                            });
                                        }}
                                        orderComponent={comp}
                                        showRemoved={!isActive}
                                    />
                                );
                            })}
                        </View>
                    </View>
                )}



                {/* Quantity */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Quantity</Text>
                    <View style={styles.quantityRow}>
                        <View style={styles.qtyBtnWrapper}>
                            <AnimatedButton style={styles.qtyBtn} onPress={() => setWorkingItem({ ...workingItem, quantity: Math.max(1, workingItem.quantity - 1) })}>
                                <Text style={styles.qtyBtnText}>−</Text>
                            </AnimatedButton>
                        </View>
                        <Text style={styles.qtyValue}>{workingItem.quantity}</Text>
                        <View style={styles.qtyBtnWrapper}>
                            <AnimatedButton style={styles.qtyBtn} onPress={() => setWorkingItem({ ...workingItem, quantity: workingItem.quantity + 1 })}>
                                <Text style={styles.qtyBtnText}>+</Text>
                            </AnimatedButton>
                        </View>
                    </View>
                </View>

                {/* Comments */}

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Special Instructions</Text>
                    <TextInput
                        style={styles.comments}
                        placeholder="Special..."
                        placeholderTextColor="rgba(0,0,0,0.4)"
                        value={workingItem.comments || ""}
                        onChangeText={(t) => setWorkingItem({ ...workingItem, comments: t })}
                        multiline
                    />
                </View>
            </ScrollView>

            {/* Footer */}
            <View style={styles.footer}>
                <AnimatedButton style={styles.cancelBtn} onPress={close}>
                    <Text style={styles.cancelText}>Cancel</Text>
                </AnimatedButton>
                <AnimatedButton style={styles.backBtn} onPress={goBack}>
                    <Text style={styles.backText}>Back</Text>
                </AnimatedButton>
                <AnimatedButton style={[styles.addBtn, !isValid && styles.addBtnDisabled]} onPress={handleAddToCart}>
                    <Text style={styles.addText}>{editMode ? "Update" : "Add to Cart"}</Text>
                </AnimatedButton>
            </View>
        </View>
    );
}

const shadow = { shadowColor: "rgb(0,0,0)", elevation: 12, shadowRadius: 5 };

const styles = StyleSheet.create({
    container: { flex: 1, },

    // Header
    header: { paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: "rgba(0,0,0,0.1)," },
    headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    variantName: { fontSize: 28, fontWeight: "800", color: "rgb(40,40,60)" },
    price: { fontSize: 24, fontWeight: "700", color: "rgb(34,197,94)" },
    summary: { marginTop: 8, fontSize: 16, lineHeight: 22 },
    defaultText: { color: "rgb(75,85,99)" },
    selectedText: { color: "rgb(147,51,234)", fontWeight: "600" },

    // Scroll
    scroll: { flex: 1 },
    scrollContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24 },

    // Section
    section: { marginBottom: 24 },
    sectionHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 4 },
    sectionTitle: { fontSize: 22, fontWeight: "700", color: "rgb(40,40,60)" },
    sectionSub: { fontSize: 14, color: "rgb(107,114,128)", marginBottom: 12 },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    badgeReq: { backgroundColor: "rgb(254,202,202)" },
    badgeOk: { backgroundColor: "rgb(187,247,208)" },
    badgeText: { fontSize: 12, fontWeight: "600", color: "#000" },
    grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 8 },

    // Comments
    comments: {
        marginTop: 8, backgroundColor: "rgb(243,244,246)", borderRadius: 12,
        padding: 14, fontSize: 16, color: "#000", minHeight: 80, textAlignVertical: "top",
    },

    // Quantity
    quantityRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 12 },
    qtyBtnWrapper: { width: 50, height: 50, marginHorizontal: 10 },
    qtyBtn: { width: 50, height: 50, borderRadius: 12, backgroundColor: "rgb(229,231,235)", alignItems: "center", justifyContent: "center", ...shadow },
    qtyBtnText: { fontSize: 28, fontWeight: "800", color: "#000" },
    qtyValue: { fontSize: 28, fontWeight: "800", color: "rgb(40,40,60)", width: 50, textAlign: "center", marginHorizontal: 10 },

    // Footer
    footer: { flexDirection: "row", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: "rgba(0,0,0,0.1)" },
    cancelBtn: { flex: 1, backgroundColor: "rgb(229,231,235)", borderRadius: 12, alignItems: "center", justifyContent: "center", paddingVertical: 14, ...shadow },
    cancelText: { fontSize: 18, fontWeight: "800", color: "rgb(75,85,99)" },
    backBtn: { flex: 1, backgroundColor: "rgb(229,231,235)", borderRadius: 12, alignItems: "center", justifyContent: "center", paddingVertical: 14, ...shadow },
    backText: { fontSize: 18, fontWeight: "800", color: "#000" },
    addBtn: { flex: 2, backgroundColor: "rgb(34,197,94)", borderRadius: 12, alignItems: "center", justifyContent: "center", paddingVertical: 14, ...shadow },
    addBtnDisabled: { backgroundColor: "rgb(156,163,175)" },
    addText: { fontSize: 18, fontWeight: "900", color: "white" },
});
