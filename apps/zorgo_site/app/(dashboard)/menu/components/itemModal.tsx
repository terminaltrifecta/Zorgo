"use client";

import { useMemo, useState, useEffect } from "react";
import {
  Button,
  Combobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Input,
} from "@headlessui/react";
import { ChevronDown, PlusIcon } from "lucide-react";
import type { Category, ItemVariant, MenuItem, Rule } from "@zorgo";
import { MenuStore, useModalStore } from "@zorgo";
import { RuleButton } from "@/app/(dashboard)/menu/components/RuleButton";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";
import { openItemVariantModal, openRuleModal } from "@/components/ModalMounter";
import ModalBase from "@/components/ModalBase";

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

interface ItemModalProps {
  itemId?: number;
  categoryId?: number;
  // When opened from catering management, new items should default to catering.
  isCatering?: boolean;
}

export function ItemModal({ itemId, categoryId, isCatering }: ItemModalProps) {
  const categories = MenuStore((state) => state.categories);
  const items = MenuStore((state) => state.items);
  const goBack = useModalStore((state) => state.goBack);
  const setWorkingData = useModalStore((state) => state.setWorkingData);

  // Subscribe to workingData from store
  const workingItem = useModalStore(
    (state) => state.stack[state.stack.length - 1]?.workingData
  ) as MenuItem | undefined;

  const [query, setQuery] = useState("");
  const [feedsHowMany, setFeedsHowMany] = useState("");

  const isCateringMode = !!isCatering;

  const cateringCategory = useMemo(
    () => categories.find((c) => c.name?.trim().toLowerCase() === "catering"),
    [categories]
  );

  const allowedCategories = useMemo(() => {
    if (isCateringMode) {
      return cateringCategory ? [cateringCategory] : [];
    }
    // Prevent normal menu items from being moved into the reserved Catering category.
    return categories.filter(
      (c) => c.name?.trim().toLowerCase() !== "catering"
    );
  }, [categories, isCateringMode, cateringCategory]);

  // Initialize workingData once if empty
  useEffect(() => {
    if (workingItem) return;
    const fromStore = items.find((i) => i.base_item_id === itemId);

    const defaultCategoryId = isCateringMode
      ? (cateringCategory?.category_id ?? categoryId)
      : categoryId;

    const fresh = fromStore ?? createDefaultItem(defaultCategoryId);

    setWorkingData(
      isCateringMode && cateringCategory
        ? { ...fresh, category_id: cateringCategory.category_id }
        : fresh
    );
  }, [
    workingItem,
    items,
    itemId,
    categoryId,
    isCateringMode,
    cateringCategory,
    setWorkingData,
  ]);

  useEffect(() => {
    if (!isCateringMode || !workingItem || !cateringCategory) return;
    if (workingItem.category_id === cateringCategory.category_id) return;
    setWorkingData({
      ...workingItem,
      category_id: cateringCategory.category_id,
    });
  }, [isCateringMode, workingItem, cateringCategory, setWorkingData]);

  // Derived values
  const filteredCategories = allowedCategories.filter((c) =>
    c.name.toLowerCase().includes(query.toLowerCase())
  );

  const numVariants = workingItem?.variants.length;
  const originalItem = items.find((i) => i.base_item_id === itemId);

  const isModified = useMemo(() => {
    if (!originalItem) return true;
    return JSON.stringify(workingItem) !== JSON.stringify(originalItem);
  }, [workingItem, originalItem]);

  const currentCategory = useMemo(() => {
    return (
      allowedCategories.find(
        (c) => c.category_id === workingItem?.category_id
      ) ||
      allowedCategories.find((c) => c.category_id === categoryId) ||
      ({ name: "Select a Category", rules: [] } as unknown as Category)
    );
  }, [allowedCategories, workingItem?.category_id, categoryId]);

  const originalVariantCount = originalItem?.variants?.length ?? 0;
  const showBasePriceInput =
    numVariants === 1 && (!originalItem || originalVariantCount === 1);

  // Keep the single default variant's name in sync with the base item name.
  // This ensures new items (including catering) get a sensible default variant name.
  useEffect(() => {
    if (!workingItem) return;
    if (!workingItem.name) return;
    if (!workingItem.variants || workingItem.variants.length !== 1) return;

    const [variant] = workingItem.variants;
    if (!variant || variant.name === workingItem.name) return;

    setWorkingData({
      ...workingItem,
      variants: [{ ...variant, name: workingItem.name }],
    });
  }, [
    workingItem?.name,
    workingItem?.variants?.length,
    isCateringMode,
    itemId,
    categoryId,
    setWorkingData,
  ]);

  // Handlers
  const handleSave = () => {
    if (!isModified) {
      // do nothing
    } else if (originalItem) {
      MenuManagementStore.getState().updateBaseItem(workingItem!);
    } else {
      MenuManagementStore.getState().createBaseItem(workingItem!);
    }
    goBack();
  };

  const handleDelete = originalItem
    ? () =>
        MenuManagementStore.getState().deleteBaseItem(originalItem.base_item_id)
    : undefined;

  const handlePriceChange = (val: string) => {
    if (numVariants !== 1) return;
    const num = parseFloat(val);
    const newPrice = !isNaN(num) ? Math.round(num * 100) : 0;
    if (!workingItem?.variants[0]) return;

    const updatedVariant: ItemVariant = {
      ...workingItem!.variants[0],
      price: newPrice,
    };
    setWorkingData({ ...workingItem!, variants: [updatedVariant] });
  };

  // Guard while initializing
  if (!workingItem) return null;

  const cateringBlocked =
    isCateringMode &&
    (!cateringCategory || cateringCategory.category_id == null);

  return (
    <ModalBase
      title={originalItem ? "Customize Your Item" : "Create New Item"}
      description="Customize your items, the rules that come in it, and its variants."
      saveLabel={isModified ? "Save and Exit" : "Exit"}
      onSave={handleSave}
      onDelete={handleDelete}
    >
      <div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
        {/* Item Info Section */}
        <div className="flex flex-col gap-4">
          <div className="grid gap-2">
            {isCateringMode ? null : (
              <>
                <div className="font-bold text-xl">Item Info</div>
                <div className="text-gray-600">Category</div>
                <Combobox
                  as="div"
                  className="relative"
                  value={workingItem.category_id}
                  onChange={(input: number | null) => {
                    input &&
                      setWorkingData({ ...workingItem, category_id: input });
                  }}
                  onClose={() => setQuery("")}
                >
                  <ComboboxInput
                    className="w-full rounded-lg border-2 p-4 outline-none data-[focus]:border-zirple-300"
                    aria-label="Category"
                    displayValue={(category_id: number) =>
                      allowedCategories.find(
                        (c) => c.category_id === category_id
                      )?.name || "No category found"
                    }
                    onChange={(event) => setQuery(event.target.value)}
                  />

                  <ComboboxButton className="group absolute inset-y-0 right-8">
                    <ChevronDown />
                  </ComboboxButton>

                  <ComboboxOptions
                    anchor="bottom start"
                    className="w-[var(--input-width)] border-2 border-gray-200 bg-white shadow-xl rounded-lg max-h-60 z-[9999] [--anchor-gap:8px]"
                  >
                    {filteredCategories.length === 0 && query !== "" ? (
                      <div className="relative cursor-default select-none p-4 text-gray-700">
                        Nothing found.
                      </div>
                    ) : (
                      filteredCategories.map((category) => (
                        <ComboboxOption
                          key={category.category_id}
                          value={category.category_id}
                          className="cursor-default items-center rounded-md p-4 select-none data-[focus]:bg-gray-200"
                        >
                          {category.name}
                        </ComboboxOption>
                      ))
                    )}
                  </ComboboxOptions>
                </Combobox>
              </>
            )}
          </div>

          {isCateringMode && !originalItem && (
            <div className="grid gap-2">
              <div className="text-gray-600">Catering Type</div>
              <div className="flex gap-2">
                <Button
                  onClick={() =>
                    setWorkingData({ ...workingItem, per_person: true })
                  }
                  className={[
                    "flex-1 rounded-lg border-2 p-4 text-center font-semibold transition",
                    workingItem.per_person === true
                      ? "border-zirple-300 bg-zirple-100 text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50",
                  ].join(" ")}
                >
                  Per-person
                </Button>
                <Button
                  onClick={() =>
                    setWorkingData({ ...workingItem, per_person: false })
                  }
                  className={[
                    "flex-1 rounded-lg border-2 p-4 text-center font-semibold transition",
                    workingItem.per_person === false
                      ? "border-zirple-300 bg-zirple-100 text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50",
                  ].join(" ")}
                >
                  Tray-style
                </Button>
              </div>
            </div>
          )}

          {/* Name Input */}
          <div className="grid gap-2">
            <div className="text-gray-600">Item Name</div>
            <Input
              placeholder="Enter Item Name"
              onChange={(e) =>
                setWorkingData({ ...workingItem, name: e.target.value })
              }
              value={workingItem.name}
              type="text"
              className="w-full rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
            />
          </div>

          {/* Price Input (Single Variant) */}
          {showBasePriceInput && (
            <div className="grid gap-2">
              <div className="text-gray-600">Base Price ($)</div>
              <Input
                placeholder={`$${(workingItem.variants[0]!.price / 100).toFixed(2)}`}
                onChange={(e) => handlePriceChange(e.target.value)}
                defaultValue={(workingItem.variants[0]!.price / 100).toFixed(2)}
                type="number"
                step="0.01"
                className="w-full rounded-lg border border-gray-500 bg-white p-4 shadow-lg focus:outline-zirple-300"
              />
            </div>
          )}

          {/* for tray style*/}
          {isCateringMode && workingItem.per_person === false && (
            <div className="grid gap-2">
              <div className="text-gray-600">Feeds how many people</div>
              <Input
                placeholder="e.g. 10"
                onChange={(e) => setFeedsHowMany(e.target.value)}
                value={feedsHowMany}
                type="number"
                min={0}
                className="w-full rounded-lg border-2 bg-white p-4 focus:outline-zirple-300"
              />
              <div className="text-sm text-gray-500">
                This field is not persisted yet; we&apos;ll wire it up later.
              </div>
            </div>
          )}
        </div>

        {/* Variants Section */}
        {originalItem && (
          <div className="grid gap-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-xl">Variants</h2>
              <Button
                onClick={() =>
                  openItemVariantModal(
                    workingItem.base_item_id,
                    undefined,
                    currentCategory.category_id
                  )
                }
                className="flex justify-between gap-4 p-2 px-4 bg-zirple-200 hover:bg-zirple-300 transition rounded-xl"
              >
                <PlusIcon className="text-white" />
              </Button>
            </div>

            {numVariants === 1 && (
              <p className="text-gray-600">
                You currently only have one variant. Add variants to express new
                sizes or types of an item!
              </p>
            )}

            {numVariants && numVariants > 1 && (
              <div className="grid gap-4">
                {workingItem.variants.map((variant) => (
                  <Button
                    className="gap-2 transform rounded-xl w-full bg-gray-100 hover:bg-gray-200 transition shadow-md p-4 pr-10 md:pr-4 flex justify-between items-center"
                    key={variant.item_id}
                    onClick={() =>
                      openItemVariantModal(
                        workingItem.base_item_id,
                        variant.item_id,
                        currentCategory.category_id
                      )
                    }
                  >
                    <div className="grid text-left">
                      <h3 className="font-bold">{variant.name}</h3>
                      <h4 className="text-gray-600">
                        {"$" + (variant.price / 100).toFixed(2)}
                      </h4>
                    </div>

                    <h3 className="text-gray-600">
                      "{variant.name} {workingItem.name}"
                    </h3>
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Rules (Modifications) Section */}
        {originalItem && (
          <div className="grid gap-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-xl">
                {workingItem.per_person === true
                  ? "Item Choices"
                  : "Modifications"}
              </h2>

              {/* new rule button */}
              <Button
                onClick={() =>
                  openRuleModal({
                    modificationType: "item",
                    parentName: workingItem.name,
                    parentId: workingItem.base_item_id,
                  })
                }
                className="flex justify-between gap-4 p-2 px-4 bg-zirple-200 hover:bg-zirple-300 transition rounded-xl"
              >
                <PlusIcon className="text-white" />
              </Button>
            </div>

            {/* Empty State */}
            {(workingItem.rules?.length || 0) +
              (currentCategory.rules?.length || 0) ===
              0 && (
              <div className="grid gap-2">
                <p className="text-gray-600">
                  You currently don't have any modifications for this item or
                  category.
                </p>
              </div>
            )}

            {/* Item Rules */}
            {workingItem.rules && (
              <div className="grid gap-4">
                {workingItem.rules.map((rule) => (
                  <RuleButton
                    key={rule.rule_id}
                    rule={rule}
                    parentType={
                      workingItem.per_person !== null
                        ? workingItem.per_person === true
                          ? "catering_tray"
                          : "catering_individual"
                        : "item"
                    }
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
              </div>
            )}

            {/* Category Rules */}
            {currentCategory.rules && (
              <div className="grid gap-4">
                {currentCategory.rules.map((rule) => (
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
              </div>
            )}
          </div>
        )}
      </div>
    </ModalBase>
  );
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
