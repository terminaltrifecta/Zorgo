"use client";

import { useMemo, useState, useEffect } from "react";
import { Button, Input } from "@headlessui/react";
import { PlusIcon, Trash } from "lucide-react";
import type { ItemVariant } from "@zorgo";
import { MenuStore, useModalStore } from "@zorgo";
import { RuleButton } from "@/app/(dashboard)/menu/components/RuleButton";
import { VisibilityPolicyEditor } from "@/app/(dashboard)/menu/components/visibilityPolicyEditor";
import { ComponentPicker } from "@/app/(dashboard)/menu/components/ComponentPicker";
import { openRuleModal } from "@/components/ModalMounter";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";
import ModalBase from "@/components/ModalBase";
import { RecipeEditor } from "@/components/inventory/RecipeEditor";

/* -------------------------------------------------------------------------- */
/*                               Main Component                               */
/* -------------------------------------------------------------------------- */

interface ItemVariantModalProps {
  baseItemId: number;
  variantId?: number;
  categoryId?: number;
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
  // Subscribe to workingData from store
  const workingVariant = useModalStore(
    (state) => state.stack[state.stack.length - 1]?.workingData,
  ) as ItemVariant | undefined;

  // Lookup parent item and category from store
  const item = items.find((i) => i.base_item_id === baseItemId);
  const category = categories.find((c) => c.category_id === categoryId);
  const originalVariant = item?.variants.find((v) => v.item_id === variantId);

  const [priceInput, setPriceInput] = useState("");

  // Initialize workingData once if empty
  useEffect(() => {
    if (!workingVariant) {
      const fresh = originalVariant ?? createDefaultVariant();
      setWorkingData(fresh);
      setPriceInput(
        originalVariant ? (originalVariant.price / 100).toFixed(2) : "",
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Intentional one-time initialization
  }, []);

  // Derived values - must be before the guard to maintain hook order
  const isModified = useMemo(() => {
    if (!workingVariant) return false;
    if (!originalVariant) return true;
    return JSON.stringify(workingVariant) !== JSON.stringify(originalVariant);
  }, [workingVariant, originalVariant]);

  // Handlers - using workingVariant! since these are only called after guard
  const handlePriceChange = (val: string) => {
    setPriceInput(val);
    const num = parseFloat(val);
    if (!isNaN(num)) {
      setWorkingData({ ...workingVariant!, price: Math.round(num * 100) });
    }
  };

  const handleSave = async () => {
    if (originalVariant) {
      await MenuManagementStore.getState().updateItemVariant(
        workingVariant!,
        baseItemId,
      );
    } else {
      await MenuManagementStore.getState().createItemVariant(
        workingVariant!,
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

  // Guard while initializing or if parent item not found
  if (!workingVariant || !item) return null;

  return (
    <ModalBase
      title="Customize Variant"
      description="Customize the item variant and the rules that come with it."
      saveLabel={isModified ? "Save and Exit" : "Exit"}
      onSave={handleSave}
    >
      <div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
        {/* Basic Info Section */}
        <div className="grid gap-4">
          <div className="flex justify-between items-center">
            <div className="font-bold text-xl">Basic Info</div>
            <Button
              className="rounded-xl h-min bg-red-500 p-3 flex justify-between items-center text-white hover:bg-red-600 transition-colors"
              onClick={handleDelete}
            >
              <Trash className="w-5 h-5" />
            </Button>
          </div>

          {/* Parent Item (Read Only) */}
          <div className="grid gap-2">
            <div className="text-white/60">Parent Item</div>
            <div className="w-full rounded-xl bg-lighterBg/60 p-4 text-white/80 cursor-default">
              {item.name}
            </div>
          </div>

          {/* Variant Name Input */}
          <div className="grid gap-2">
            <div className="text-white/60">Variant Name</div>
            <div className="relative">
              <Input
                placeholder="e.g. Large"
                onChange={(e) =>
                  setWorkingData({ ...workingVariant, name: e.target.value })
                }
                value={workingVariant.name}
                type="text"
                className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors pr-40"
              />
              <div className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 text-sm pointer-events-none">
                Shows as "{workingVariant.name || "Large"} {item.name}"
              </div>
            </div>
          </div>

          {/* Variant Price Input */}
          <div className="grid gap-2">
            <div className="text-white/60">Variant Price (In $)</div>
            <Input
              placeholder="$0.00"
              onChange={(e) => handlePriceChange(e.target.value)}
              value={priceInput}
              type="number"
              step="0.01"
              className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
            />
          </div>
        </div>

        <VisibilityPolicyEditor
          itemId={originalVariant?.item_id}
          baseItemId={item.base_item_id}
          categoryId={category?.category_id}
          targetName={`${workingVariant.name || "this variant"} ${item.name}`.trim()}
        />

        {/* Base Components Section */}
        <div className="grid gap-4">
          <h2 className="font-bold text-xl">Base Components</h2>
          <p className="text-white/60 text-sm">
            Components included in this variant by default.
          </p>
          <ComponentPicker
            components={workingVariant.components ?? []}
            onChange={(components) =>
              setWorkingData({ ...workingVariant, components })
            }
          />
        </div>

        <RecipeEditor
          itemId={originalVariant?.item_id}
          itemName={`${workingVariant.name || ""} ${item.name}`.trim() || item.name}
          franchiseId={item.franchise_id}
        />

        {/* Rule Groups Section */}
        <div className="grid gap-4">
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-xl">Modification Groups</h2>
            <Button
              onClick={() =>
                openRuleModal({
                  modificationType: "variant",
                  parentName: `${workingVariant.name} ${item.name}`,
                  parentId: workingVariant.item_id,
                })
              }
              className="flex justify-between items-center gap-2 px-4 py-2 rounded-full text-white hover:bg-white hover:text-primaryBg transition-colors"
            >
              <div>Add Modification</div>
              <PlusIcon className="w-5 h-5" />
            </Button>
          </div>

          {/* Empty State */}
          {(workingVariant.rules?.length || 0) +
            (category?.rules?.length || 0) +
            (item.rules?.length || 0) ===
            0 && (
            <div className="grid gap-2">
              <p className="text-white/60">
                You currently don't have any modifications for this item,
                variant, or category.
              </p>
            </div>
          )}

          {/* Variant Rules (Editable) */}
          {workingVariant.rules &&
            workingVariant.rules.map((rule) => (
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

          {/* Item Rules (Read Only) */}
          {item.rules &&
            item.rules.map((rule) => (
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

          {/* Category Rules (Read Only) */}
          {category?.rules &&
            category.rules.map((rule) => (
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
        </div>
      </div>
    </ModalBase>
  );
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
