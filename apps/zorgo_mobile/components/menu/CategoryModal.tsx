import { useEffect, useMemo } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import type { Category } from "@zorgo/universal/interfaces";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import MenuManagementStore from "@zorgo/universal/store/MenuManagementStore";
import { Plus } from "lucide-react-native";
import ModalBase from "./ModalBase";
import { RuleButton } from "./RuleButton";
import { openItemModal, openRuleModal } from "./menuModalHelpers";

interface CategoryModalProps {
    categoryId?: number;
}

function createDefaultCategory(): Category {
    return {
        category_id: 0,
        name: "",
        rules: [],
    };
}

export function CategoryModal({ categoryId }: CategoryModalProps) {
    const categories = MenuStore((state) => state.categories);
    const allItems = MenuStore((state) => state.items);
    const allRules = MenuStore((state) => state.rules);
    const close = useModalStore((state) => state.close);
    const setWorkingData = useModalStore((state) => state.setWorkingData);

    const workingCategory = useModalStore(
        (state) => state.stack[state.stack.length - 1]?.workingData,
    ) as Category | undefined;

    const originalCategory = categories.find((c) => c.category_id === categoryId);

    useEffect(() => {
        if (!workingCategory) {
            const fresh = originalCategory ?? createDefaultCategory();
            setWorkingData(fresh);
        }
    }, [workingCategory, originalCategory, setWorkingData]);

    const isModified = useMemo(() => {
        if (!workingCategory) return false;
        if (!originalCategory) {
            return workingCategory.name.trim().length > 0;
        }
        return (
            JSON.stringify(workingCategory) !== JSON.stringify(originalCategory)
        );
    }, [workingCategory, originalCategory]);

    if (!workingCategory) return null;

    const isValid = workingCategory.name.length > 0;

    const rules = allRules.filter(
        (rule) => rule.category_id === workingCategory.category_id,
    );

    const items = allItems.filter(
        (item) => item.category_id === workingCategory.category_id,
    );

    const handleSave = () => {
        if (originalCategory) {
            MenuManagementStore.getState().updateCategory(workingCategory);
        } else {
            MenuManagementStore.getState().createCategory(workingCategory.name);
        }
        close();
    };

    const handleDelete = originalCategory
        ? () => {
              MenuManagementStore.getState().deleteCategory(
                  originalCategory.category_id,
              );
              close();
          }
        : undefined;

    return (
        <ModalBase
            title="Customize Category"
            description="Customize the details of this category."
            isModified={isModified}
            onSave={handleSave}
            saveDisabled={!isValid}
            onDelete={handleDelete}
            deleteLabel="Delete Category"
        >
            <View className="gap-8">
                <Text className="text-white text-xl font-bold">Category Info</Text>

                <View className="gap-2">
                    <Text className="text-white/60">Category Name</Text>
                    <TextInput
                        className="w-full rounded-xl bg-lighterBg p-4 text-white text-lg"
                        placeholder="Enter category name"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={workingCategory.name}
                        onChangeText={(name) =>
                            setWorkingData({ ...workingCategory, name })
                        }
                    />
                </View>

                {originalCategory ? (
                    <View className="gap-4">
                        <View className="flex-row items-center justify-between">
                            <Text className="text-white text-xl font-bold">
                                Items
                            </Text>
                            <Pressable
                                className="rounded-full p-2 bg-lighterBg"
                                onPress={() =>
                                    openItemModal(
                                        undefined,
                                        workingCategory.category_id,
                                    )
                                }
                            >
                                <Plus color="white" size={20} />
                            </Pressable>
                        </View>

                        {items.length === 0 ? (
                            <Text className="text-white/60">
                                No items in this category yet.
                            </Text>
                        ) : (
                            items.map((item) => (
                                <Pressable
                                    key={item.base_item_id}
                                    className="rounded-2xl bg-lighterBg p-4 flex-row justify-between items-center"
                                    onPress={() =>
                                        openItemModal(
                                            item.base_item_id,
                                            workingCategory.category_id,
                                        )
                                    }
                                >
                                    <View>
                                        <Text className="text-white font-bold text-lg">
                                            {item.name}
                                        </Text>
                                        <Text className="text-white/60">
                                            {item.variants.length} variant
                                            {item.variants.length === 1
                                                ? ""
                                                : "s"}
                                        </Text>
                                    </View>
                                    {item.variants[0] ? (
                                        <Text className="text-white/60">
                                            From $
                                            {(item.variants[0].price / 100).toFixed(
                                                2,
                                            )}
                                        </Text>
                                    ) : null}
                                </Pressable>
                            ))
                        )}
                    </View>
                ) : null}

                {originalCategory ? (
                    <View className="gap-4">
                        <View className="flex-row items-center justify-between">
                            <Text className="text-white text-xl font-bold">
                                Modifications
                            </Text>
                            <Pressable
                                className="rounded-full p-2 bg-lighterBg"
                                onPress={() =>
                                    openRuleModal({
                                        modificationType: "category",
                                        parentName: workingCategory.name,
                                        parentId: workingCategory.category_id,
                                    })
                                }
                            >
                                <Plus color="white" size={20} />
                            </Pressable>
                        </View>

                        {rules.length === 0 ? (
                            <Text className="text-white/60">
                                No modifications for this category yet.
                            </Text>
                        ) : (
                            rules.map((rule) => (
                                <RuleButton
                                    key={rule.rule_id}
                                    rule={rule}
                                    parentType="category"
                                    parentName={workingCategory.name}
                                    parentId={workingCategory.category_id}
                                    onClick={(r) =>
                                        openRuleModal({
                                            modificationType: "category",
                                            parentName: workingCategory.name,
                                            parentId: workingCategory.category_id,
                                            rule: r,
                                        })
                                    }
                                />
                            ))
                        )}
                    </View>
                ) : null}
            </View>
        </ModalBase>
    );
}
