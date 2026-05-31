import { useEffect, useMemo, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { formFieldFullWidthClassName } from "../ui/inputStyles";
import type { ItemVariant } from "@zorgo/universal/interfaces";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import MenuManagementStore from "@zorgo/universal/store/MenuManagementStore";
import ModalBase from "./ModalBase";
import { RuleButton } from "./RuleButton";
import { openRuleModal } from "./menuModalHelpers";
import {
    ModalReadOnlyField,
    ModalSectionHeader,
    ModalSeparator,
} from "./modalLayout";

interface ItemVariantModalProps {
    baseItemId: number;
    variantId?: number;
    categoryId?: number;
}

function createDefaultVariant(): ItemVariant {
    return {
        item_id: Math.floor(Math.random() * 1000000),
        name: "",
        price: 0,
        components: [],
        rules: [],
    };
}

export function ItemVariantModal({
    baseItemId,
    variantId,
    categoryId,
}: ItemVariantModalProps) {
    const items = MenuStore((state) => state.items);
    const categories = MenuStore((state) => state.categories);
    const goBack = useModalStore((state) => state.goBack);
    const setWorkingData = useModalStore((state) => state.setWorkingData);

    const workingVariant = useModalStore(
        (state) => state.stack[state.stack.length - 1]?.workingData,
    ) as ItemVariant | undefined;

    const item = items.find((i) => i.base_item_id === baseItemId);
    const category = categories.find((c) => c.category_id === categoryId);
    const originalVariant = item?.variants.find((v) => v.item_id === variantId);

    const [priceInput, setPriceInput] = useState("");

    useEffect(() => {
        if (workingVariant) return;
        const fresh = originalVariant ?? createDefaultVariant();
        setWorkingData(fresh);
        setPriceInput(
            originalVariant ? (originalVariant.price / 100).toFixed(2) : "",
        );
    }, [workingVariant, originalVariant, setWorkingData]);

    const isModified = useMemo(() => {
        if (!workingVariant) return false;
        if (!originalVariant) return true;
        return JSON.stringify(workingVariant) !== JSON.stringify(originalVariant);
    }, [workingVariant, originalVariant]);

    if (!workingVariant || !item) return null;

    const handlePriceChange = (val: string) => {
        setPriceInput(val);
        const num = parseFloat(val);
        if (!isNaN(num)) {
            setWorkingData({ ...workingVariant, price: Math.round(num * 100) });
        }
    };

    const handleSave = async () => {
        if (originalVariant) {
            await MenuManagementStore.getState().updateItemVariant(
                workingVariant,
                baseItemId,
            );
        } else {
            await MenuManagementStore.getState().createItemVariant(
                workingVariant,
                baseItemId,
            );
        }
        goBack();
    };

    const handleDelete = async () => {
        if (originalVariant) {
            await MenuManagementStore.getState().deleteItemVariant(
                originalVariant.item_id,
                baseItemId,
            );
        }
        goBack();
    };

    return (
        <ModalBase
            title="Customize Variant"
            description="Customize the variant and its modification groups."
            isModified={isModified}
            onSave={handleSave}
            onDelete={originalVariant ? handleDelete : undefined}
            deleteLabel="Delete Variant"
        >
            <View className="gap-4">
                <ModalSectionHeader title="Basic Info" />

                <ModalReadOnlyField label="Parent Item" value={item.name} />

                <View className="gap-2">
                    <Text className="text-white/60">Variant Name</Text>
                    <TextInput
                        className={formFieldFullWidthClassName}
                        placeholder="e.g. Large"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={workingVariant.name}
                        onChangeText={(name) =>
                            setWorkingData({ ...workingVariant, name })
                        }
                    />
                    <Text className="text-white/40 text-sm">
                        Shows as &quot;{workingVariant.name || "Large"}{" "}
                        {item.name}&quot;
                    </Text>
                </View>

                <View className="gap-2">
                    <Text className="text-white/60">Variant Price ($)</Text>
                    <TextInput
                        className={formFieldFullWidthClassName}
                        placeholder="0.00"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={priceInput}
                        onChangeText={handlePriceChange}
                        keyboardType="decimal-pad"
                    />
                </View>
            </View>

            <ModalSeparator />

            <View className="gap-4">
                <ModalSectionHeader
                    title="Modification Groups"
                    onAdd={() =>
                        openRuleModal({
                            modificationType: "variant",
                            parentName: `${workingVariant.name} ${item.name}`,
                            parentId: workingVariant.item_id,
                        })
                    }
                />

                {(workingVariant.rules?.length || 0) +
                    (category?.rules?.length || 0) +
                    (item.rules?.length || 0) ===
                0 ? (
                    <Text className="text-white/60">
                        No modifications for this variant, item, or category.
                    </Text>
                ) : null}

                <View className="gap-4">
                    {workingVariant.rules?.map((rule) => (
                        <RuleButton
                            key={rule.rule_id}
                            rule={rule}
                            parentType="variant"
                            parentName={workingVariant.name}
                            parentId={workingVariant.item_id}
                            onClick={(r) =>
                                openRuleModal({
                                    modificationType: "variant",
                                    parentName: `${workingVariant.name} ${item.name}`,
                                    parentId: workingVariant.item_id,
                                    rule: r,
                                })
                            }
                        />
                    ))}

                    {item.rules?.map((rule) => (
                        <RuleButton
                            key={rule.rule_id}
                            rule={rule}
                            parentType="item"
                            parentName={item.name}
                            parentId={item.base_item_id}
                            onClick={(r) =>
                                openRuleModal({
                                    modificationType: "item",
                                    parentName: item.name,
                                    parentId: item.base_item_id,
                                    rule: r,
                                })
                            }
                        />
                    ))}

                    {category?.rules?.map((rule) => (
                        <RuleButton
                            key={rule.rule_id}
                            rule={rule}
                            parentType="category"
                            parentName={category.name}
                            parentId={category.category_id}
                            onClick={(r) =>
                                openRuleModal({
                                    modificationType: "category",
                                    parentName: category.name,
                                    parentId: category.category_id,
                                    rule: r,
                                })
                            }
                        />
                    ))}
                </View>
            </View>
        </ModalBase>
    );
}
