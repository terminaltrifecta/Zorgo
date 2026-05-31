import { useEffect, useMemo } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { formFieldFullWidthClassName } from "../ui/inputStyles";
import type { Category } from "@zorgo/universal/interfaces";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import MenuManagementStore from "@zorgo/universal/store/MenuManagementStore";
import ModalBase from "./ModalBase";
import { RuleButton } from "./RuleButton";
import { openItemModal, openRuleModal } from "./menuModalHelpers";
import {
    ModalSectionHeader,
    ModalSeparator,
    modalListRowClassName,
} from "./modalLayout";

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
            <View className="gap-4">
                <ModalSectionHeader title="Category Info" />

                <View className="gap-2">
                    <Text className="text-white/60">Category Name</Text>
                    <TextInput
                        className={formFieldFullWidthClassName}
                        placeholder="Enter category name"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={workingCategory.name}
                        onChangeText={(name) =>
                            setWorkingData({ ...workingCategory, name })
                        }
                    />
                </View>
            </View>

            {originalCategory ? (
                <>
                    <ModalSeparator />

                    <View className="gap-4">
                        <ModalSectionHeader
                            title="Items"
                            onAdd={() =>
                                openItemModal(
                                    undefined,
                                    workingCategory.category_id,
                                )
                            }
                        />

                        {items.length === 0 ? (
                            <Text className="text-white/60">
                                No items in this category yet.
                            </Text>
                        ) : (
                            <View className="gap-4">
                                {items.map((item) => (
                                    <Pressable
                                        key={item.base_item_id}
                                        className={`${modalListRowClassName} flex-row justify-between items-center`}
                                        onPress={() =>
                                            openItemModal(
                                                item.base_item_id,
                                                workingCategory.category_id,
                                            )
                                        }
                                    >
                                        <View>
                                            <Text className="text-white font-medium text-xl capitalize">
                                                {item.name}
                                            </Text>
                                            <Text className="text-white text-lg opacity-50">
                                                {item.variants.length} variant
                                                {item.variants.length === 1
                                                    ? ""
                                                    : "s"}
                                            </Text>
                                        </View>
                                        {item.variants[0] ? (
                                            <Text className="text-white text-lg opacity-50">
                                                From $
                                                {(
                                                    item.variants[0].price /
                                                    100
                                                ).toFixed(2)}
                                            </Text>
                                        ) : null}
                                    </Pressable>
                                ))}
                            </View>
                        )}
                    </View>
                </>
            ) : null}

            {originalCategory ? (
                <>
                    <ModalSeparator />

                    <View className="gap-4">
                        <ModalSectionHeader
                            title="Modifications"
                            onAdd={() =>
                                openRuleModal({
                                    modificationType: "category",
                                    parentName: workingCategory.name,
                                    parentId: workingCategory.category_id,
                                })
                            }
                        />

                        {rules.length === 0 ? (
                            <Text className="text-white/60">
                                No modifications for this category yet.
                            </Text>
                        ) : (
                            <View className="gap-4">
                                {rules.map((rule) => (
                                    <RuleButton
                                        key={rule.rule_id}
                                        rule={rule}
                                        parentType="category"
                                        parentName={workingCategory.name}
                                        parentId={workingCategory.category_id}
                                        onClick={(r) =>
                                            openRuleModal({
                                                modificationType: "category",
                                                parentName:
                                                    workingCategory.name,
                                                parentId:
                                                    workingCategory.category_id,
                                                rule: r,
                                            })
                                        }
                                    />
                                ))}
                            </View>
                        )}
                    </View>
                </>
            ) : null}
        </ModalBase>
    );
}
