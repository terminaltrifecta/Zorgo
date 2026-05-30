import { useEffect, useMemo } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import type {
    Category,
    ItemVariant,
    MenuItem,
} from "@zorgo/universal/interfaces";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import MenuManagementStore from "@zorgo/universal/store/MenuManagementStore";
import { Plus } from "lucide-react-native";
import ModalBase from "./ModalBase";
import { Dropdown } from "@/components/ui/Dropdown";
import { RuleButton } from "./RuleButton";
import { openItemVariantModal, openRuleModal } from "./menuModalHelpers";

interface ItemModalProps {
    itemId?: number;
    categoryId?: number;
}

function createDefaultItem(categoryId?: number): MenuItem {
    return {
        base_item_id: 0,
        name: "",
        franchise_id: 0,
        category_id: categoryId || 0,
        per_person: null,
        variants: [
            {
                item_id: 0,
                name: "Standard",
                price: 0,
                components: [],
                rules: [],
            },
        ],
        rules: [],
    };
}

export function ItemModal({ itemId, categoryId }: ItemModalProps) {
    const categories = MenuStore((state) => state.categories);
    const items = MenuStore((state) => state.items);
    const goBack = useModalStore((state) => state.goBack);
    const setWorkingData = useModalStore((state) => state.setWorkingData);

    const workingItem = useModalStore(
        (state) => state.stack[state.stack.length - 1]?.workingData,
    ) as MenuItem | undefined;

    const allowedCategories = useMemo(
        () =>
            categories.filter(
                (c) => c.name?.trim().toLowerCase() !== "catering",
            ),
        [categories],
    );

    useEffect(() => {
        if (workingItem) return;
        const fromStore = items.find((i) => i.base_item_id === itemId);
        const fresh = fromStore ?? createDefaultItem(categoryId);
        setWorkingData(fresh);
    }, [workingItem, items, itemId, categoryId, setWorkingData]);

    const originalItem = items.find((i) => i.base_item_id === itemId);

    const isModified = useMemo(() => {
        if (!workingItem) return false;
        if (!originalItem) return true;
        return JSON.stringify(workingItem) !== JSON.stringify(originalItem);
    }, [workingItem, originalItem]);

    const currentCategory = useMemo(() => {
        return (
            allowedCategories.find(
                (c) => c.category_id === workingItem?.category_id,
            ) ||
            allowedCategories.find((c) => c.category_id === categoryId) ||
            ({
                category_id: 0,
                name: "Select a Category",
                rules: [],
            } as Category)
        );
    }, [allowedCategories, workingItem?.category_id, categoryId]);

    const numVariants = workingItem?.variants.length ?? 0;
    const originalVariantCount = originalItem?.variants?.length ?? 0;
    const showBasePriceInput =
        numVariants === 1 && (!originalItem || originalVariantCount === 1);

    useEffect(() => {
        if (!workingItem?.name) return;
        if (!workingItem.variants || workingItem.variants.length !== 1) return;

        const [variant] = workingItem.variants;
        if (!variant || variant.name === workingItem.name) return;

        setWorkingData({
            ...workingItem,
            variants: [{ ...variant, name: workingItem.name }],
        });
    }, [workingItem, setWorkingData]);

    if (!workingItem) return null;

    const handleSave = () => {
        if (originalItem) {
            MenuManagementStore.getState().updateBaseItem(workingItem);
        } else {
            MenuManagementStore.getState().createBaseItem(workingItem);
        }
        goBack();
    };

    const handleDelete = originalItem
        ? () => {
              MenuManagementStore.getState().deleteBaseItem(
                  originalItem.base_item_id,
              );
              goBack();
          }
        : undefined;

    const handlePriceChange = (val: string) => {
        if (numVariants !== 1) return;
        const num = parseFloat(val);
        const newPrice = !isNaN(num) ? Math.round(num * 100) : 0;
        if (!workingItem.variants[0]) return;

        const updatedVariant: ItemVariant = {
            ...workingItem.variants[0],
            price: newPrice,
        };
        setWorkingData({ ...workingItem, variants: [updatedVariant] });
    };

    return (
        <ModalBase
            title={originalItem ? "Customize Your Item" : "Create New Item"}
            description="Customize your item, variants, and modifications."
            isModified={isModified}
            onSave={handleSave}
            onDelete={handleDelete}
            deleteLabel="Delete Item"
        >
            <View className="gap-8">
                <Text className="text-white text-xl font-bold">Item Info</Text>

                <View className="gap-2">
                    <Text className="text-white/60">Category</Text>
                    <Dropdown<Category>
                        selected={allowedCategories.find(
                            (category) =>
                                category.category_id ===
                                workingItem.category_id,
                        )}
                        setSelected={(category) =>
                            setWorkingData({
                                ...workingItem,
                                category_id: category.category_id,
                            })
                        }
                        isSelected={(category) =>
                            category.category_id === workingItem.category_id
                        }
                        getLabel={(category) => category.name}
                        options={allowedCategories}
                    />
                </View>

                <View className="gap-2">
                    <Text className="text-white/60">Item Name</Text>
                    <TextInput
                        className="w-full rounded-xl bg-lighterBg p-4 text-white text-lg"
                        placeholder="Enter item name"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={workingItem.name}
                        onChangeText={(name) =>
                            setWorkingData({ ...workingItem, name })
                        }
                    />
                </View>

                {showBasePriceInput ? (
                    <View className="gap-2">
                        <Text className="text-white/60">Base Price ($)</Text>
                        <TextInput
                            className="w-full rounded-xl bg-lighterBg p-4 text-white text-lg"
                            placeholder={(
                                workingItem.variants[0]!.price / 100
                            ).toFixed(2)}
                            placeholderTextColor="rgba(255,255,255,0.4)"
                            defaultValue={(
                                workingItem.variants[0]!.price / 100
                            ).toFixed(2)}
                            onChangeText={handlePriceChange}
                            keyboardType="decimal-pad"
                        />
                    </View>
                ) : null}

                {originalItem ? (
                    <View className="gap-4">
                        <View className="flex-row items-center justify-between">
                            <Text className="text-white text-xl font-bold">
                                Variants
                            </Text>
                            <Pressable
                                className="rounded-full p-2 bg-lighterBg"
                                onPress={() =>
                                    openItemVariantModal(
                                        workingItem.base_item_id,
                                        undefined,
                                        currentCategory.category_id,
                                    )
                                }
                            >
                                <Plus color="white" size={20} />
                            </Pressable>
                        </View>

                        {numVariants === 1 ? (
                            <Text className="text-white/60">
                                You currently only have one variant. Add
                                variants for new sizes or types.
                            </Text>
                        ) : null}

                        {numVariants > 1
                            ? workingItem.variants.map((variant) => (
                                  <Pressable
                                      key={variant.item_id}
                                      className="rounded-2xl bg-lighterBg p-4 gap-1"
                                      onPress={() =>
                                          openItemVariantModal(
                                              workingItem.base_item_id,
                                              variant.item_id,
                                              currentCategory.category_id,
                                          )
                                      }
                                  >
                                      <Text className="text-white font-bold text-lg">
                                          {variant.name}
                                      </Text>
                                      <Text className="text-white/60 text-lg">
                                          ${(variant.price / 100).toFixed(2)}
                                      </Text>
                                  </Pressable>
                              ))
                            : null}
                    </View>
                ) : null}

                {originalItem ? (
                    <View className="gap-4">
                        <View className="flex-row items-center justify-between">
                            <Text className="text-white text-xl font-bold">
                                Modifications
                            </Text>
                            <Pressable
                                className="rounded-full p-2 bg-lighterBg"
                                onPress={() =>
                                    openRuleModal({
                                        modificationType: "item",
                                        parentName: workingItem.name,
                                        parentId: workingItem.base_item_id,
                                    })
                                }
                            >
                                <Plus color="white" size={20} />
                            </Pressable>
                        </View>

                        {(workingItem.rules?.length || 0) +
                            (currentCategory.rules?.length || 0) ===
                        0 ? (
                            <Text className="text-white/60">
                                No modifications for this item or category yet.
                            </Text>
                        ) : null}

                        {workingItem.rules?.map((rule) => (
                            <RuleButton
                                key={rule.rule_id}
                                rule={rule}
                                parentType="item"
                                parentName={workingItem.name}
                                parentId={workingItem.base_item_id}
                                onClick={(r) =>
                                    openRuleModal({
                                        modificationType: "item",
                                        parentName: workingItem.name,
                                        parentId: workingItem.base_item_id,
                                        rule: r,
                                    })
                                }
                            />
                        ))}

                        {currentCategory.rules?.map((rule) => (
                            <RuleButton
                                key={rule.rule_id}
                                rule={rule}
                                parentType="category"
                                parentName={currentCategory.name}
                                parentId={currentCategory.category_id}
                                onClick={(r) =>
                                    openRuleModal({
                                        modificationType: "item",
                                        parentName: workingItem.name,
                                        parentId: workingItem.base_item_id,
                                        rule: r,
                                    })
                                }
                            />
                        ))}
                    </View>
                ) : null}
            </View>
        </ModalBase>
    );
}
