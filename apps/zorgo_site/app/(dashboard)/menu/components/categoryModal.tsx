"use client";

import { useMemo, useEffect } from "react";
import { Button, Input } from "@headlessui/react";
import type { Category } from "@zorgo";
import { MenuStore, useModalStore } from "@zorgo";
import { PlusIcon } from "lucide-react";
import { RuleButton } from "./RuleButton";
import { VisibilityPolicyEditor } from "./visibilityPolicyEditor";
import { openItemModal, openRuleModal } from "@/components/ModalMounter";
import MenuManagementStore from "@/stores/slices/MenuManagementStore";
import ModalBase from "@/components/ModalBase";

interface CategoryModalProps {
  categoryId?: number;
}

export function CategoryModal({ categoryId }: CategoryModalProps) {
  const categories = MenuStore((state) => state.categories);
  const allItems = MenuStore((state) => state.items);
  const allRules = MenuStore((state) => state.rules);
  const close = useModalStore((state) => state.close);
  const setWorkingData = useModalStore((state) => state.setWorkingData);

  // Subscribe to workingData from store
  const workingCategory = useModalStore(
    (state) => state.stack[state.stack.length - 1]?.workingData,
  ) as Category | undefined;

  // Lookup original from store
  const originalCategory = categories.find((c) => c.category_id === categoryId);

  // Initialize/re-initialize workingData when empty/invalidated.
  useEffect(() => {
    if (!workingCategory) {
      const fresh = originalCategory ?? createDefaultCategory();
      setWorkingData(fresh);
    }
  }, [workingCategory, originalCategory, setWorkingData]);

  // Guard while initializing
  if (!workingCategory) return null;

  // Derived values
  const isValid = workingCategory.name.length > 0;

  const rules = allRules.filter(
    (rule) => rule.category_id === workingCategory.category_id,
  );

  const items = allItems.filter(
    (item) => item.category_id === workingCategory.category_id,
  );

  // Handlers
  const handleSave = () => {
    if (originalCategory) {
      MenuManagementStore.getState().updateCategory(workingCategory);
    } else {
      MenuManagementStore.getState().createCategory(workingCategory.name);
    }
    close();
  };

  const handleDelete = originalCategory
    ? () =>
        MenuManagementStore.getState().deleteCategory(
          originalCategory.category_id,
        )
    : undefined;

  return (
    <ModalBase
      title="Customize Category"
      description="Customize the details of this category."
      saveLabel="Save and Exit"
      onSave={handleSave}
      saveDisabled={!isValid}
      onDelete={handleDelete}
    >
      <div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
        <div className="font-bold text-xl">Category Info</div>

        <div className="flex gap-4 w-full">
          <div className="grid gap-2 w-full">
            <div className="text-white/60">Category Name</div>
            <Input
              placeholder="Enter Category Name"
              onChange={(e) =>
                setWorkingData({ ...workingCategory, name: e.target.value })
              }
              defaultValue={workingCategory.name}
              type="text"
              className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
            />
          </div>
        </div>

        <VisibilityPolicyEditor
          categoryId={originalCategory?.category_id}
          targetName={workingCategory.name || "this category"}
        />

        {/* Items Relating To Category */}
        {originalCategory && (
          <div className="grid gap-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-xl">Items</h2>
              <Button
                onClick={() =>
                  openItemModal(undefined, workingCategory.category_id)
                }
                className="p-2 rounded-full text-white hover:bg-white hover:text-primaryBg transition-colors"
              >
                <PlusIcon className="h-5 w-5" />
              </Button>
            </div>

            {items.length === 0 && (
              <p className="text-white/60">
                You currently don't have any items in this category. Create an
                item to get started!
              </p>
            )}

            {items.length > 0 && (
              <div className="grid gap-4">
                {items.map((item) => (
                  <Button
                    key={item.base_item_id}
                    className="gap-2 transform rounded-2xl w-full bg-lighterBg border-2 border-transparent hover:border-faintWhite transition-all shadow-lg p-4 pr-10 md:pr-4 flex justify-between items-center"
                    onClick={() =>
                      openItemModal(
                        item.base_item_id,
                        workingCategory.category_id,
                      )
                    }
                  >
                    <div className="grid text-left">
                      <h3 className="font-bold">{item.name}</h3>
                      <h4 className="text-white/60">
                        {item.variants.length} variant
                        {item.variants.length > 1 && "s"}
                      </h4>
                    </div>
                    <h4 className="text-white/60">
                      {item.variants[0] &&
                        `From $${item.variants[0]?.price / 100}`}
                    </h4>
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Rules (Modifications) Section */}
        {originalCategory && (
          <div className="grid gap-4">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-xl">Modifications</h2>
              <Button
                onClick={() =>
                  openRuleModal({
                    modificationType: "category",
                    parentName: workingCategory.name,
                    parentId: workingCategory.category_id,
                  })
                }
                className="p-2 rounded-full text-white hover:bg-white hover:text-primaryBg transition-colors"
              >
                <PlusIcon className="h-5 w-5" />
              </Button>
            </div>

            {/* Empty State */}
            {rules.length === 0 && (
              <div className="grid gap-2">
                <p className="text-white/60">
                  You currently don't have any modifications for this category.
                </p>
              </div>
            )}

            {/* Rules */}
            {rules.length > 0 && (
              <div className="grid gap-4">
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
                        parentName: workingCategory.name,
                        parentId: workingCategory.category_id,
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

function createDefaultCategory(): Category {
  return {
    category_id: 0,
    name: "",
    rules: [],
  };
}
