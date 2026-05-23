import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TextInput,
    Pressable,
    Keyboard,
    useWindowDimensions,
} from "react-native";
import AnimatedButton from "@zorgo/native/components/AnimatedButton";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import { CartStore, PromotionStore, useGetMenu } from "@zorgo/universal";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import OptionButton from "./_components/OptionButton";
import {
    NavArrowDownSolid,
    NavArrowRight,
    NavArrowUpSolid,
    TrashSolid,
} from "iconoir-react-native";
import {
    ItemVariant,
    MenuItem,
    OrderItem,
    OrderComponent,
    Component,
    Rule,
    RuleComponent,
    RuleItem,
    Promotion,
} from "@zorgo/universal/interfaces";
import { twMerge } from "tailwind-merge";
import { KeyboardAwareScreen } from "../EmployeeInputComponents/KeyboardAwareScreen";
import { VariantPriceLabel } from "../VariantPriceLabel";
import { openPromoCatalogModal } from "../ModalMounter";

interface RuleSelectionModalProps {
    baseItemId?: number;
    variant?: ItemVariant;
    editMode?: boolean;
    editIndex?: number;
    existingItem?: OrderItem;
}

interface RuleSelectionWorkingData {
    baseItemId?: number;
    selectedVariantId: number | null;
    workingItem: OrderItem | null;
    overridePromo?: Promotion | null;
}

const CUSTOMIZATION_FOOTER_HEIGHT = 112;

function menuParent(
    menu: MenuItem[],
    variant: ItemVariant,
    baseItemId?: number,
): MenuItem | undefined {
    if (baseItemId != null) {
        return menu.find((i) => i.base_item_id === baseItemId);
    }
    return menu.find((i) => i.variants.some((v) => v.item_id === variant.item_id));
}

function createWorkingItem(variant: ItemVariant, parent: MenuItem): OrderItem {
    return {
        item_id: variant.item_id,
        base_item_id: parent.base_item_id,
        category_id: parent.category_id,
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
    const { goBack, close, getWorkingData, setWorkingData } = useModalStore();
    const addItem = CartStore((s) => s.addItem);
    const updateItem = CartStore((s) => s.updateItem);
    const removeItem = CartStore((s) => s.removeItem);
    const liveCartItems = CartStore((s) => s.workingOrder.items);
    const { height } = useWindowDimensions();
    const [keyboardHeight, setKeyboardHeight] = useState(0);

    const menu = useGetMenu();

    const variants = useMemo<ItemVariant[]>(() => {
        if (baseItemId != null) {
            const parent = menu.find((i) => i.base_item_id === baseItemId);
            return parent?.variants ?? [];
        }
        return variantFromProps ? [variantFromProps] : [];
    }, [baseItemId, menu, variantFromProps]);

    const saved = getWorkingData() as RuleSelectionWorkingData | undefined;

    useEffect(() => {
        const showSubscription = Keyboard.addListener("keyboardDidShow", (event) => {
            setKeyboardHeight(event.endCoordinates.height);
        });
        const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
            setKeyboardHeight(0);
        });

        return () => {
            showSubscription.remove();
            hideSubscription.remove();
        };
    }, []);

    const [selectedVariantId, setSelectedVariantId] = useState<number | null>(
        () => {
            if (variantFromProps) return variantFromProps.item_id;
            if (editMode && existingItem) return existingItem.item_id;
            if (
                saved?.baseItemId === baseItemId &&
                saved?.selectedVariantId != null
            )
                return saved.selectedVariantId;
            if (variants.length >= 1) return variants[0]!.item_id;
            return null;
        },
    );

    const variant = useMemo<ItemVariant | null>(() => {
        if (variantFromProps) return variantFromProps;
        if (selectedVariantId == null) return null;
        return variants.find((v) => v.item_id === selectedVariantId) ?? null;
    }, [selectedVariantId, variantFromProps, variants]);

    // initialize item into modal
    const [workingItem, setWorkingItem] = useState<OrderItem | null>(() => {
        if (editMode && existingItem) return existingItem;
        if (
            saved?.baseItemId === baseItemId &&
            saved?.selectedVariantId === selectedVariantId &&
            saved?.workingItem
        ) {
            return saved.workingItem;
        }
        if (!variant) return null;
        const p = menuParent(menu, variant, baseItemId);
        return p ? createWorkingItem(variant, p) : null;
    });

    // Derived directly from workingData. goBack() preserves parent workingData when
    // dismissing dialogs, and onSelect writes to the parent stack slot (index=1), so
    // this value survives opening/closing PromoCatalogModal without local state.
    const overridePromo: Promotion | null | undefined =
        saved && "overridePromo" in saved ? saved.overridePromo : undefined;

    useEffect(() => {
        setWorkingData({
            baseItemId,
            selectedVariantId,
            workingItem,
            overridePromo,
        } satisfies RuleSelectionWorkingData);
    }, [baseItemId, overridePromo, selectedVariantId, setWorkingData, workingItem]);

    // Auto-select the only variant (or re-sync when menu loads)
    useEffect(() => {
        if (variantFromProps) return;
        if (selectedVariantId != null) return;
        if (variants.length >= 1) {
            setSelectedVariantId(variants[0]!.item_id);
        }
    }, [selectedVariantId, variantFromProps, variants]);

    // Initialize working item once a variant becomes available
    useEffect(() => {
        if (workingItem) return;
        if (!variant) return;
        const p = menuParent(menu, variant, baseItemId);
        if (!p) return;
        setWorkingItem(createWorkingItem(variant, p));
    }, [baseItemId, menu, variant, workingItem]);

    const handleVariantChange = useCallback(
        (nextVariant: ItemVariant) => {
            setSelectedVariantId(nextVariant.item_id);
            setWorkingItem((prev) => {
                const p = menuParent(menu, nextVariant, baseItemId);
                if (!p) return prev ?? null;
                const next = createWorkingItem(nextVariant, p);
                if (prev) {
                    next.quantity = prev.quantity;
                    next.comments = prev.comments;
                }
                return next;
            });
        },
        [baseItemId, menu],
    );

    const originalPrice = useMemo(
        () => (workingItem ? calculateItemPrice(workingItem) : 0),
        [workingItem],
    );
    const displayPrice = useMemo(() => {
        if (!workingItem) return 0;
        if (
            variant?.display_price == null ||
            variant.display_price >= variant.price
        ) {
            return originalPrice;
        }

        const selectionsTotal =
            workingItem.selections?.reduce((ruleSum, ruleSelection) => {
                return (
                    ruleSum +
                    ruleSelection.selections.reduce(
                        (selSum, selection) => selSum + selection.upcharge,
                        0,
                    )
                );
            }, 0) ?? 0;

        return (variant.display_price + selectionsTotal) * workingItem.quantity;
    }, [originalPrice, variant, workingItem]);
    const hasDiscountedDisplayPrice = displayPrice < originalPrice;

    const activeComponents = useMemo(
        () =>
            (workingItem?.components || [])
                .filter((c) => c.quantity_servings > 0)
                .map((c) => ({ id: c.id, name: c.name, isDefault: true })),
        [workingItem?.components],
    );

    // Selected rule options for display
    const selectedOptions = useMemo(
        () =>
            (workingItem?.selections || []).flatMap((rs) =>
                rs.selections.map((s) => ({
                    id: s.id,
                    name: s.name,
                    isDefault: false,
                })),
            ),
        [workingItem?.selections],
    );

    // Combined list for header
    const allComponents = useMemo(
        () =>
            [...activeComponents, ...selectedOptions].sort((a, b) =>
                a.name.localeCompare(b.name),
            ),
        [activeComponents, selectedOptions],
    );

    // Validation
    const isValid = useMemo(() => {
        if (!variant || !workingItem) return false;
        return (variant.rules ?? []).every((rule) => {
            if (rule.min_selection === 0) return true;
            const count =
                workingItem.selections
                    ?.find((s) => s.rule_id === rule.rule_id)
                    ?.selections.reduce((acc, s) => acc + s.quantity, 0) ?? 0;
            return count >= rule.min_selection;
        });
    }, [variant, workingItem]);

    const displayedPromo = useMemo<Promotion | null>(() => {
        if (overridePromo !== undefined) return overridePromo;
        const activePromotions = PromotionStore.getState().activePromotions;
        // In edit mode, read applied_promo_id from the live CartStore item so that
        // wipeItemPromos() (called when an order-level promo is applied) is reflected
        // immediately — the existingItem prop is stale from modal-open time.
        const liveAppliedPromoId =
            editMode && editIndex != null
                ? liveCartItems[editIndex]?.applied_promo_id
                : existingItem?.applied_promo_id;
        const promoId = liveAppliedPromoId ?? variant?.active_promo_id;
        return activePromotions.find((p) => p.id === promoId) ?? null;
    }, [overridePromo, editMode, editIndex, liveCartItems, existingItem?.applied_promo_id, variant?.active_promo_id]);

    // Handle rule selection (component or item)
    const handleRuleSelection = (
        rule: Rule,
        option: RuleComponent | RuleItem,
        type: "component" | "item",
    ) => {
        const id =
            type === "component"
                ? (option as RuleComponent).component_id
                : (option as RuleItem).item_id;

        setWorkingItem((currentItem) => {
            if (!currentItem) return currentItem;

            const currentSelections = currentItem.selections ?? [];
            const existingRuleSelection = currentSelections.find(
                (s) => s.rule_id === rule.rule_id,
            );

            const isAlreadySelected = existingRuleSelection?.selections.some(
                (sel) => sel.id === id && sel.type === type,
            );

            if (isAlreadySelected) {
                const updatedSelections = currentSelections
                    .map((ruleSelection) =>
                        ruleSelection.rule_id === rule.rule_id
                            ? {
                                ...ruleSelection,
                                selections: ruleSelection.selections.filter(
                                    (sel) =>
                                        !(sel.id === id && sel.type === type),
                                ),
                            }
                            : ruleSelection,
                    )
                    .filter((ruleSelection) => ruleSelection.selections.length > 0);

                return { ...currentItem, selections: updatedSelections };
            }

            const currentCount =
                existingRuleSelection?.selections.reduce(
                    (total, sel) => total + sel.quantity,
                    0,
                ) ?? 0;

            if (currentCount >= rule.max_selection!) {
                return currentItem;
            }

            const newSelection = {
                id,
                quantity: 1,
                type,
                upcharge: option.upcharge_price || 0,
                name: option.name,
            };

            if (existingRuleSelection) {
                const updatedSelections = currentSelections.map((ruleSelection) =>
                    ruleSelection.rule_id === rule.rule_id
                        ? {
                            ...ruleSelection,
                            selections: [
                                ...ruleSelection.selections,
                                newSelection,
                            ],
                        }
                        : ruleSelection,
                );
                return { ...currentItem, selections: updatedSelections };
            }

            const newRuleSelection = {
                rule_id: rule.rule_id!,
                group_name: rule.group_name,
                selections: [newSelection],
            };
            return {
                ...currentItem,
                selections: [...currentSelections, newRuleSelection],
            };
        });
    };

    const handleAddToCart = () => {
        if (!workingItem || !isValid) return;
        close();
        if (editMode && editIndex !== undefined) {
            updateItem(workingItem, editIndex, overridePromo);
        } else {
            addItem(workingItem, overridePromo);
        }
    };

    const handleDeleteFromCart = useCallback(() => {
        if (!editMode) return;
        if (editIndex == null) return;
        removeItem(editIndex);
        close();
    }, [close, editIndex, editMode, removeItem]);

    // If we don't yet have a variant selected, render variant selection as the first "rule".
    if (!variant) {
        if (variants.length === 0) {
            // Menu may still be loading; avoid closing prematurely.
            if (baseItemId != null && menu.length === 0) return null;
            close();
            return null;
        }

        return (
            <View style={styles.container}>
                <View style={styles.header}>
                    <View style={styles.headerRow}>
                        <Text style={styles.variantName}>Choose a Variant</Text>
                    </View>
                </View>

                <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.scrollContent}
                >
                    <View style={styles.section}>
                        <Text className="text-white text-2xl font-semibold">
                            Variant
                        </Text>
                        <View style={styles.variantGrid}>
                            {variants.map((v) => (
                                <Pressable
                                    key={v.item_id}
                                    className="flex-1 bg-lighterBg rounded-xl p-8 border-2 border-faintWhite"
                                    style={{ elevation: 10 }}
                                    onPress={() => handleVariantChange(v)}
                                >
                                    <Text className="text-white text-xl">
                                        {v.name}
                                    </Text>
                                    <VariantPriceLabel
                                        priceCents={v.price}
                                        displayPriceCents={v.display_price}
                                        tone="darkBg"
                                        size="lg"
                                    />
                                </Pressable>
                            ))}
                        </View>
                    </View>
                </ScrollView>
            </View>
        );
    }

    if (!workingItem) return null;

    return (
        <View style={styles.container}>
            {/* Content */}
            <View style={styles.scroll}>
                <KeyboardAwareScreen
                    keyboardHeight={keyboardHeight}
                    screenHeight={height - CUSTOMIZATION_FOOTER_HEIGHT}
                    contentMaxWidth={9999}
                    centerWhenKeyboardHidden={false}
                    keyboardPaddingBottom={32}
                    restingPaddingBottom={48}
                    applyKeyboardInset={false}
                >
                {/* Variant (treated as the first rule) */}
                {baseItemId != null && variants.length > 1 && (
                    <View style={styles.section}>
                        <Text className="text-white text-2xl font-semibold">
                            Select a variant
                        </Text>
                        <View style={styles.variantGrid}>
                            {variants.map((v) => {
                                const toggled = v.item_id === variant.item_id;
                                return (
                                    <View
                                        className="w-[25%] p-2"
                                        key={v.item_id}
                                    >
                                        <Pressable
                                            className={twMerge(
                                                "bg-primaryBg rounded-xl p-8 border-2 border-faintWhite",
                                                toggled ? "bg-lighterBg" : "",
                                            )}
                                            style={{ elevation: 10 }}
                                            onPress={() =>
                                                handleVariantChange(v)
                                            }
                                        >
                                            <Text className="text-white text-xl">
                                                {v.name}
                                            </Text>
                                            <VariantPriceLabel
                                                priceCents={v.price}
                                                displayPriceCents={v.display_price}
                                                tone="darkBg"
                                                size="lg"
                                            />
                                        </Pressable>
                                    </View>
                                );
                            })}
                        </View>
                    </View>
                )}

                {/* Rules */}
                {(variant.rules ?? []).map((rule: Rule) => {
                    const ruleSelection = workingItem.selections?.find(
                        (s) => s.rule_id === rule.rule_id,
                    );
                    const totalSelected =
                        ruleSelection?.selections.reduce(
                            (a, s) => a + s.quantity,
                            0,
                        ) ?? 0;
                    const isRequired = rule.min_selection > 0;
                    const isSatisfied = totalSelected >= rule.min_selection;
                    const maxSel = rule.max_selection!;
                    const minSel = rule.min_selection;

                    let message = "";
                    if (maxSel != Infinity) {
                        if (minSel == maxSel) message = `Choose ${minSel}`;
                        else message = `Choose ${minSel} to ${maxSel}`;
                    } else if (minSel > 0) {
                        message = `Choose at least ${minSel}`;
                    } else {
                        message = "Choose any";
                    }

                    return (
                        <View key={rule.rule_id} style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <Text className="text-white text-2xl font-semibold">
                                    {rule.group_name}
                                </Text>
                            </View>

                            <View className="flex-row items-center gap-2">
                                <Text className="text-white text-xl italic opacity-75">
                                    {message}
                                </Text>
                                <Text
                                    className={twMerge(
                                        "text-xl",
                                        isSatisfied
                                            ? "text-green-500"
                                            : "text-red-500",
                                    )}
                                >
                                    *
                                </Text>
                            </View>

                            <View style={styles.grid}>
                                {(rule.components ?? []).map((comp) => {
                                    const sel = ruleSelection?.selections.find(
                                        (s) =>
                                            s.id === comp.component_id &&
                                            s.type === "component",
                                    );
                                    const selectionLimitReached =
                                        !sel && totalSelected >= maxSel;
                                    return (
                                        <OptionButton
                                            key={`comp-${comp.component_id}`}
                                            toggled={!!sel}
                                            type="ruleComponent"
                                            disabled={selectionLimitReached}
                                            onPress={() =>
                                                handleRuleSelection(
                                                    rule,
                                                    comp,
                                                    "component",
                                                )
                                            }
                                            ruleComponent={comp}
                                        />
                                    );
                                })}
                                {(rule.items ?? []).map((item) => {
                                    const sel = ruleSelection?.selections.find(
                                        (s) =>
                                            s.id === item.item_id &&
                                            s.type === "item",
                                    );
                                    const selectionLimitReached =
                                        !sel && totalSelected >= maxSel;
                                    return (
                                        <OptionButton
                                            key={`item-${item.item_id}`}
                                            toggled={!!sel}
                                            type="ruleItem"
                                            disabled={selectionLimitReached}
                                            onPress={() =>
                                                handleRuleSelection(
                                                    rule,
                                                    item,
                                                    "item",
                                                )
                                            }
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
                        <Text className="text-white text-2xl font-semibold">
                            Default Ingredients
                        </Text>
                        <View style={styles.grid}>
                            {(workingItem.components ?? []).map((comp) => {
                                const original = variant.components?.find(
                                    (c) => c.id === comp.id,
                                ) as Component;
                                const isActive = comp.quantity_servings > 0;
                                return (
                                    <OptionButton
                                        key={`default-${comp.id}`}
                                        toggled={isActive}
                                        type="component"
                                        onPress={() => {
                                            const originalQuantity =
                                                original?.servings_per_item ??
                                                1;
                                            setWorkingItem((currentItem) => {
                                                if (!currentItem) return currentItem;
                                                return {
                                                    ...currentItem,
                                                    components:
                                                        currentItem.components?.map(
                                                            (c) =>
                                                                c.id === comp.id
                                                                    ? {
                                                                        ...c,
                                                                        quantity_servings:
                                                                            c.quantity_servings > 0
                                                                                ? 0
                                                                                : originalQuantity,
                                                                    }
                                                                    : c,
                                                        ),
                                                };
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

                {/* Comments */}

                <View style={styles.section} className="w-3/4">
                    <Text className="text-white text-2xl font-semibold">
                        Special Instructions
                    </Text>
                    <TextInput
                        className="rounded-xl p-4 text-xl bg-primaryBg text-white border-2 border-faintWhite mt-4"
                        placeholder="Any comments for the kitchen?"
                        placeholderTextColor="rgba(255,255,255,0.5)"
                        value={workingItem.comments || ""}
                        onChangeText={(t) =>
                            setWorkingItem((currentItem) =>
                                currentItem
                                    ? { ...currentItem, comments: t }
                                    : currentItem,
                            )
                        }
                        multiline
                    />
                </View>

                {/* Promotion selector */}
                <View style={styles.section}>
                    <Text className="text-white/60 text-xs font-semibold uppercase tracking-widest mb-3">
                        Promotion
                    </Text>
                    <AnimatedButton
                        className={`flex-row items-center gap-3 px-4 py-3 rounded-xl border-2 ${
                            displayedPromo
                                ? "bg-primary border-primary"
                                : "border-faintWhite"
                        }`}
                        onPress={() =>
                            openPromoCatalogModal({
                                currentPromoId: displayedPromo?.id,
                                itemContext: workingItem
                                    ? {
                                        baseItemId: workingItem.base_item_id,
                                        itemId: workingItem.item_id,
                                        categoryId: workingItem.category_id,
                                    }
                                    : undefined,
                                workingItem: workingItem ?? undefined,
                                onSelect: (promo) => {
                                    const store = useModalStore.getState();
                                    const ruleIdx = store.stack.findIndex(m => m.type === "RULE_SELECTION_MODAL");
                                    if (ruleIdx < 0) return;
                                    const parentData = store.stack[ruleIdx]?.workingData ?? {};
                                    store.setWorkingData({ ...parentData, overridePromo: promo }, store.stack.length - 1 - ruleIdx);
                                },
                            })
                        }
                    >
                        <Text
                            className={`text-base font-bold flex-1 ${displayedPromo ? "text-primaryText" : "text-white/70"}`}
                        >
                            {displayedPromo ? displayedPromo.name : "No promotion"}
                        </Text>
                        <NavArrowRight
                            width={14}
                            height={14}
                            color={displayedPromo ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.3)"}
                            strokeWidth={2}
                        />
                    </AnimatedButton>
                </View>
                </KeyboardAwareScreen>
            </View>

            {/* Footer */}
            <View
                className="bg-darkerBg px-4 border-t border-faintWhite"
                style={{ height: CUSTOMIZATION_FOOTER_HEIGHT }}
            >
                {/* Row 1: name + controls */}
                <View className="flex-row gap-4 items-center flex-1">
                    <Text className="text-white text-3xl font-semibold flex-1 ml-4">
                        {workingItem?.name}
                    </Text>

                    {/* count control */}
                    <Incrementer
                        workingItem={workingItem}
                        setWorkingItem={(item) => setWorkingItem(item)}
                        onDelete={
                            editMode && editIndex != null
                                ? handleDeleteFromCart
                                : undefined
                        }
                    />
                    <AnimatedButton
                        className={`bg-primary rounded-xl p-4 py-3 border-2 border-faintWhite flex-row items-center gap-2 ${!isValid && "opacity-50"}`}
                        onPress={handleAddToCart}
                        style={{ elevation: 10 }}
                    >
                        <View className="flex-row items-center gap-2">
                            <Text className="text-white text-xl font-semibold">
                                {editMode ? "Update" : "Add to Cart"} $
                                {(displayPrice / 100).toFixed(2)}
                            </Text>
                            {hasDiscountedDisplayPrice ? (
                                <Text
                                    className="text-white text-base font-semibold opacity-60"
                                    style={{ textDecorationLine: "line-through" }}
                                >
                                    ${(originalPrice / 100).toFixed(2)}
                                </Text>
                            ) : null}
                        </View>
                    </AnimatedButton>
                </View>
            </View>
        </View>
    );
}

const Incrementer = ({
    workingItem,
    setWorkingItem,
    onDelete,
}: {
    workingItem: OrderItem;
    setWorkingItem: (item: OrderItem) => void;
    onDelete?: () => void;
}) => {
    return (
        <View
            className="flex-row items-center gap-4 border-2 border-faintWhite rounded-xl p-4 py-2 bg-darkerBg"
            style={{ elevation: 10 }}
        >
            {/* decrement button */}
            <AnimatedButton
                className="px-2"
                onPress={() => {
                    const next = workingItem.quantity - 1;

                    if (next <= 0) {
                        if (onDelete) {
                            onDelete();
                            return;
                        }
                        // If no delete action is supplied, clamp at 1 (e.g. add-to-cart flow).
                        setWorkingItem({ ...workingItem, quantity: 1 });
                        return;
                    }

                    setWorkingItem({ ...workingItem, quantity: next });
                }}
            >
                {workingItem.quantity <= 1 && onDelete ? (
                    <TrashSolid
                        color="rgba(255,255,255,0.75)"
                        width={20}
                        height={20}
                    />
                ) : (
                    <NavArrowDownSolid
                        color={
                            workingItem.quantity === 1
                                ? "rgba(255,255,255,0)"
                                : "rgba(255,255,255,0.75)"
                        }
                        width={30}
                        height={30}
                    />
                )}
            </AnimatedButton>

            {/* count text */}
            <Text className="text-white text-xl font-semibold">
                {workingItem?.quantity}
            </Text>

            {/* increment button */}
            <AnimatedButton
                className="px-2"
                onPress={() =>
                    setWorkingItem({
                        ...workingItem,
                        quantity: workingItem?.quantity + 1,
                    })
                }
            >
                <NavArrowUpSolid
                    color="rgba(255,255,255,0.75)"
                    width={30}
                    height={30}
                />
            </AnimatedButton>
        </View>
    );
};

const shadow = { shadowColor: "rgb(0,0,0)", elevation: 12, shadowRadius: 5 };

const styles = StyleSheet.create({
    container: { flex: 1 },

    // Header
    header: {
        paddingHorizontal: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(0,0,0,0.1),",
    },
    headerRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    variantName: { fontSize: 28, fontWeight: "800", color: "rgb(40,40,60)" },
    summary: { marginTop: 8, fontSize: 16, lineHeight: 22 },
    defaultText: { color: "rgb(75,85,99)" },
    selectedText: { color: "rgb(147,51,234)", fontWeight: "600" },

    // Scroll
    scroll: { flex: 1 },
    scrollContent: { paddingHorizontal: 32, paddingTop: 32, paddingBottom: 32 },

    // Section
    section: { marginBottom: 24 },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginBottom: 4,
    },
    sectionSub: { fontSize: 14, color: "rgb(107,114,128)", marginBottom: 12 },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    badgeReq: { backgroundColor: "rgb(254,202,202)" },
    badgeOk: { backgroundColor: "rgb(187,247,208)" },
    badgeText: { fontSize: 12, fontWeight: "600", color: "#000" },
    grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 8 },

    // Variant "rule"
    variantGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginTop: 12,
    },
    variantBtn: {
        width: 180,
        paddingVertical: 14,
        paddingHorizontal: 12,
        borderRadius: 12,
        backgroundColor: "white",
        alignItems: "center",
        justifyContent: "center",
        ...shadow,
    },
    variantBtnSelected: {
        borderWidth: 3,
        borderColor: "rgb(147,51,234)",
    },
    variantBtnText: { fontSize: 18, fontWeight: "800", color: "#000" },
    variantBtnSubText: {
        marginTop: 4,
        fontSize: 14,
        fontWeight: "700",
        color: "rgb(75,85,99)",
    },

    // Comments
    comments: {
        marginTop: 8,
        backgroundColor: "rgb(243,244,246)",
        borderRadius: 12,
        padding: 14,
        fontSize: 16,
        color: "#000",
        minHeight: 80,
        textAlignVertical: "top",
    },

    // Quantity
    quantityRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        marginTop: 12,
    },
    qtyBtnWrapper: { width: 50, height: 50, marginHorizontal: 10 },
    qtyBtn: {
        width: 50,
        height: 50,
        borderRadius: 12,
        backgroundColor: "rgb(229,231,235)",
        alignItems: "center",
        justifyContent: "center",
        ...shadow,
    },
    qtyBtnText: { fontSize: 28, fontWeight: "800", color: "#000" },
    qtyValue: {
        fontSize: 28,
        fontWeight: "800",
        color: "rgb(40,40,60)",
        width: 50,
        textAlign: "center",
        marginHorizontal: 10,
    },

    // Footer
    footer: {
        flexDirection: "row",
        gap: 12,
        minHeight: CUSTOMIZATION_FOOTER_HEIGHT,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: "rgba(0,0,0,0.1)",
    },
    cancelBtn: {
        flex: 1,
        backgroundColor: "rgb(229,231,235)",
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 14,
        ...shadow,
    },
    cancelText: { fontSize: 18, fontWeight: "800", color: "rgb(75,85,99)" },
    backBtn: {
        flex: 1,
        backgroundColor: "rgb(229,231,235)",
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 14,
        ...shadow,
    },
    backText: { fontSize: 18, fontWeight: "800", color: "#000" },
    addBtn: {
        flex: 2,
        backgroundColor: "rgb(147,51,234)",
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 14,
        ...shadow,
    },
    addBtnDisabled: { backgroundColor: "rgb(156,163,175)" },
    addText: { fontSize: 18, fontWeight: "900", color: "white" },
});
