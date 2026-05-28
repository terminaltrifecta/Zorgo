import { useEffect, useMemo } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import type {
    MenuItem,
    Rule,
    RuleComponent,
    RuleItem,
} from "@zorgo/universal/interfaces";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import MenuManagementStore from "@zorgo/universal/store/MenuManagementStore";
import { Trash, X } from "lucide-react-native";
import ModalBase from "./ModalBase";
import SelectionSearch from "./SelectionSearch";

interface RuleModalProps {
    modificationType?: "item" | "variant" | "category";
    parentName?: string;
    parentId?: number;
    rule?: Rule;
}

function getParentName(items: MenuItem[], itemId: number): string | null {
    for (const item of items) {
        for (const variant of item.variants) {
            if (variant.item_id === itemId) {
                return item.name;
            }
        }
    }
    return null;
}

function createDefaultRule(
    parentId?: number,
    modificationType?: "item" | "variant" | "category",
): Rule {
    return {
        rule_id: 0,
        base_item_id: modificationType === "item" ? parentId : undefined,
        item_id: modificationType === "variant" ? parentId : undefined,
        category_id: modificationType === "category" ? parentId : undefined,
        group_name: "",
        min_selection: 0,
        max_selection: undefined,
        included_quantity: 3,
        items: [],
        components: [],
    };
}

export function RuleModal({
    modificationType,
    parentName,
    parentId,
    rule,
}: RuleModalProps) {
    const goBack = useModalStore((state) => state.goBack);
    const setWorkingData = useModalStore((state) => state.setWorkingData);
    const menuItems = MenuStore((state) => state.items);

    const workingRule = useModalStore(
        (state) => state.stack[state.stack.length - 1]?.workingData,
    ) as Rule | undefined;

    const isNew = !rule;

    useEffect(() => {
        if (workingRule) return;
        const fresh = rule ?? createDefaultRule(parentId, modificationType);
        setWorkingData(fresh);
    }, [workingRule, rule, parentId, modificationType, setWorkingData]);

    const isModified = useMemo(() => {
        if (!workingRule) return false;
        if (isNew) return true;
        return JSON.stringify(workingRule) !== JSON.stringify(rule);
    }, [workingRule, rule, isNew]);

    if (!workingRule) return null;

    const handleSave = async () => {
        if (isNew) {
            await MenuManagementStore.getState().createRule(workingRule);
        } else {
            await MenuManagementStore.getState().updateRule(workingRule);
        }
        goBack();
    };

    const handleDelete = async () => {
        if (rule?.rule_id) {
            await MenuManagementStore.getState().deleteRule(rule.rule_id);
        }
        goBack();
    };

    const handleDeleteOption = (index: number, type: "item" | "component") => {
        if (type === "item") {
            const newItems = [...(workingRule.items || [])];
            newItems.splice(index, 1);
            setWorkingData({ ...workingRule, items: newItems });
        } else {
            const newComponents = [...(workingRule.components || [])];
            newComponents.splice(index, 1);
            setWorkingData({ ...workingRule, components: newComponents });
        }
    };

    const handleAddSelection = (
        selection: RuleItem | RuleComponent,
        type: "item" | "component",
    ) => {
        if (type === "item") {
            const ruleItem = selection as RuleItem;
            const exists = workingRule.items?.some(
                (item) => item.item_id === ruleItem.item_id,
            );
            if (exists) return;
            setWorkingData({
                ...workingRule,
                items: [...(workingRule.items || []), ruleItem],
            });
        } else {
            const ruleComponent = selection as RuleComponent;
            const exists = workingRule.components?.some(
                (comp) => comp.component_id === ruleComponent.component_id,
            );
            if (exists) return;
            setWorkingData({
                ...workingRule,
                components: [...(workingRule.components || []), ruleComponent],
            });
        }
    };

    const handleUpdateItemUpcharge = (index: number, dollarValue: string) => {
        const cents = Math.round(parseFloat(dollarValue || "0") * 100);
        const newItems = [...(workingRule.items || [])] as RuleItem[];
        const currentItem = newItems[index];
        if (!currentItem) return;
        newItems[index] = {
            item_id: currentItem.item_id,
            name: currentItem.name,
            quantity: currentItem.quantity,
            upcharge_price: cents,
        };
        setWorkingData({ ...workingRule, items: newItems });
    };

    const handleUpdateComponentUpcharge = (
        index: number,
        dollarValue: string,
    ) => {
        const cents = Math.round(parseFloat(dollarValue || "0") * 100);
        const newComponents = [...(workingRule.components || [])] as RuleComponent[];
        const currentComponent = newComponents[index];
        if (!currentComponent) return;
        newComponents[index] = {
            component_id: currentComponent.component_id,
            name: currentComponent.name,
            quantity: currentComponent.quantity,
            upcharge_price: cents,
        };
        setWorkingData({ ...workingRule, components: newComponents });
    };

    return (
        <ModalBase
            title="Customize Modification"
            description="Customize the details of a modification."
            saveLabel={isModified ? "Save and Exit" : "Exit"}
            onSave={handleSave}
        >
            <View className="gap-8">
                <View className="flex-row items-center justify-between">
                    <Text className="text-white text-xl font-bold">Basic Info</Text>
                    <Pressable
                        className="rounded-xl bg-red-500 p-3"
                        onPress={handleDelete}
                    >
                        <Trash color="white" size={18} />
                    </Pressable>
                </View>

                <View className="flex-row gap-4">
                    <View className="flex-1 gap-2">
                        <Text className="text-white/60">Modification Type</Text>
                        <View className="rounded-xl bg-lighterBg/60 p-4">
                            <Text className="text-white/80">
                                {modificationType || ""}
                            </Text>
                        </View>
                    </View>
                    <View className="flex-1 gap-2">
                        <Text className="text-white/60">Parent</Text>
                        <View className="rounded-xl bg-lighterBg/60 p-4">
                            <Text className="text-white/80">{parentName || ""}</Text>
                        </View>
                    </View>
                </View>

                <View className="gap-2">
                    <Text className="text-white/60">Modification Name</Text>
                    <TextInput
                        className="w-full rounded-xl bg-lighterBg p-4 text-white text-lg"
                        placeholder="e.g. Extra Flavor"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={workingRule.group_name}
                        onChangeText={(group_name) =>
                            setWorkingData({ ...workingRule, group_name })
                        }
                    />
                </View>

                <View className="flex-row gap-4">
                    <View className="flex-1 gap-2">
                        <Text className="text-white/60">Minimum Selections</Text>
                        <TextInput
                            className="w-full rounded-xl bg-lighterBg p-4 text-white text-lg"
                            keyboardType="number-pad"
                            value={String(workingRule.min_selection)}
                            onChangeText={(value) =>
                                setWorkingData({
                                    ...workingRule,
                                    min_selection: parseInt(value, 10) || 0,
                                })
                            }
                        />
                    </View>
                    <View className="flex-1 gap-2">
                        <Text className="text-white/60">Maximum Selections</Text>
                        <TextInput
                            className="w-full rounded-xl bg-lighterBg p-4 text-white text-lg"
                            keyboardType="number-pad"
                            value={
                                workingRule.max_selection != null
                                    ? String(workingRule.max_selection)
                                    : ""
                            }
                            onChangeText={(value) =>
                                setWorkingData({
                                    ...workingRule,
                                    max_selection: parseInt(value, 10) || 0,
                                })
                            }
                        />
                    </View>
                </View>

                <View className="gap-4">
                    <Text className="text-white text-xl font-bold">Options</Text>
                    <SelectionSearch onSelect={handleAddSelection} />

                    {(!workingRule.items?.length && !workingRule.components?.length) ? (
                        <Text className="text-white/60">
                            Search above to add items or components customers can
                            choose from.
                        </Text>
                    ) : null}

                    {workingRule.items?.map((option, index) => (
                        <View
                            key={option.item_id || index}
                            className="rounded-2xl bg-lighterBg p-4 flex-row items-center justify-between gap-3"
                        >
                            <View className="flex-1">
                                <Text className="text-white font-semibold">
                                    {option.name}{" "}
                                    {getParentName(menuItems, option.item_id)}
                                </Text>
                                <Text className="text-white/50 text-xs">Item</Text>
                            </View>
                            <TextInput
                                className="w-24 rounded-xl bg-primaryBg/60 p-2 text-white text-sm text-center"
                                keyboardType="decimal-pad"
                                placeholder="0.00"
                                value={
                                    option.upcharge_price > 0
                                        ? (option.upcharge_price / 100).toFixed(2)
                                        : ""
                                }
                                onChangeText={(value) =>
                                    handleUpdateItemUpcharge(index, value)
                                }
                            />
                            <Pressable
                                onPress={() => handleDeleteOption(index, "item")}
                            >
                                <X color="rgba(255,255,255,0.6)" size={18} />
                            </Pressable>
                        </View>
                    ))}

                    {workingRule.components?.map((option, index) => (
                        <View
                            key={option.component_id || index}
                            className="rounded-2xl bg-lighterBg p-4 flex-row items-center justify-between gap-3"
                        >
                            <View className="flex-1">
                                <Text className="text-white font-semibold">
                                    {option.name}
                                </Text>
                                <Text className="text-white/50 text-xs">
                                    Component
                                </Text>
                            </View>
                            <TextInput
                                className="w-24 rounded-xl bg-primaryBg/60 p-2 text-white text-sm text-center"
                                keyboardType="decimal-pad"
                                placeholder="0.00"
                                value={
                                    option.upcharge_price > 0
                                        ? (option.upcharge_price / 100).toFixed(2)
                                        : ""
                                }
                                onChangeText={(value) =>
                                    handleUpdateComponentUpcharge(index, value)
                                }
                            />
                            <Pressable
                                onPress={() =>
                                    handleDeleteOption(index, "component")
                                }
                            >
                                <X color="rgba(255,255,255,0.6)" size={18} />
                            </Pressable>
                        </View>
                    ))}
                </View>
            </View>
        </ModalBase>
    );
}
