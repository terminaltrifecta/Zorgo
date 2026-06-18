import {
  Category,
  MenuItem,
  ItemVariant,
  Rule,
  Component,
  supabase,
  RuleComponent,
  RuleItem,
  VisibilityConditionDocument,
  VisibilityEffect,
  VisibilityConditionGroup,
  VisibilityConditionGroupAssignment,
  Platforms,
  validateVisibilityConditionDocument,
} from "@zorgo";
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { PostgrestError } from "@supabase/supabase-js";
import MenuStore from "@zorgo/universal/store/MenuStore";
import { LocationStore } from "@zorgo";

interface MenuManagementState {
  wasCallSuccessful: (
    functionName: string,
    callback: (data: any) => void,
    error?: PostgrestError | null,
    data?: any,
  ) => void;
  // all async functions

  // categories
  createCategory: (categoryName: string) => Promise<void>;
  updateCategory: (category: Category) => Promise<void>;
  deleteCategory: (categoryId: number) => Promise<void>;

  // base items
  // creates a base item with no children

  // did you know that there is an Omit type that lets you type something without a certain property?
  // resolves with the created item (so callers can attach children) or null on failure
  createBaseItem: (
    baseItem: Omit<MenuItem, "base_item_id">,
  ) => Promise<MenuItem | null>;
  updateBaseItem: (baseItem: MenuItem) => Promise<void>;

  // deletes base item and ALL children
  deleteBaseItem: (baseItemId: number) => Promise<void>;

  // item variants

  // creates on behalf of a base item
  createItemVariant: (
    itemVariant: ItemVariant,
    baseItemId: number,
  ) => Promise<void>;
  updateItemVariant: (
    itemVariant: ItemVariant,
    baseItemId: number,
  ) => Promise<void>;
  deleteItemVariant: (
    itemVariantId: number,
    baseItemId: number,
  ) => Promise<void>;

  // rules

  createRule: (rule: Rule) => Promise<void>;
  updateRule: (rule: Rule) => Promise<void>;
  _syncLocalRule: (rule: Rule, action: "upsert" | "delete") => void;
  deleteRule: (ruleId: number) => Promise<void>;

  // components
  createComponent: (component: Component) => Promise<void>;
  updateComponent: (component: Component) => Promise<void>;
  deleteComponent: (componentId: number) => Promise<void>;

  // item_components (recipe: which components are in a variant)
  syncItemComponents: (itemId: number, components: Component[]) => Promise<void>;

  listVisibilityConditionGroups: (
    franchiseId?: number,
  ) => Promise<VisibilityConditionGroup[]>;
  createVisibilityConditionGroup: (input: {
    name: string;
    platform: Platforms;
    condition?: VisibilityConditionDocument;
  }) => Promise<VisibilityConditionGroup | null>;
  updateVisibilityConditionGroup: (
    groupId: number,
    patch: Partial<
      Pick<
        VisibilityConditionGroup,
        "name" | "platform" | "condition" | "display_label"
      >
    >,
  ) => Promise<VisibilityConditionGroup | null>;
  deleteVisibilityConditionGroup: (groupId: number) => Promise<void>;
  listVisibilityAssignments: (input: {
    item_id?: number;
    base_item_id?: number;
    category_id?: number;
  }) => Promise<VisibilityConditionGroupAssignment[]>;
  attachVisibilityConditionGroup: (
    visibility_condition_group_id: number,
    effect?: VisibilityEffect,
    item_id?: number,
    base_item_id?: number,
    category_id?: number,
  ) => Promise<VisibilityConditionGroupAssignment | null>;
  updateVisibilityAssignment: (
    assignmentId: number,
    patch: Pick<VisibilityConditionGroupAssignment, "effect">,
  ) => Promise<VisibilityConditionGroupAssignment | null>;
  detachVisibilityConditionGroup: (assignmentId: number) => Promise<void>;
  clearVisibilityAssignments: (
    item_id?: number,
    base_item_id?: number,
    category_id?: number,
  ) => Promise<void>;
}

// Create the management store with management-specific functions only
// It will use UniversalMenuStore for state operations
const MenuManagementStore = create<MenuManagementState>()(
  immer((set, get) => ({
    wasCallSuccessful: (functionName, callback, error, data) => {
      if (error) {
        console.log(`[MENU MANAGEMENT] Error in ${functionName}:`);
        console.log("postgres error: " + JSON.stringify(error, null, 2));
      } else {
        console.log(`[MENU MANAGEMENT] Success in ${functionName}`);
        callback(data);
      }
    },

    createCategory: async (categoryName: string) => {
      const locationFranchiseId = LocationStore.getState().franchiseId;
      const menuFranchiseId = MenuStore.getState().franchiseId;

      const franchiseIdForInsert = locationFranchiseId ?? menuFranchiseId;

      if (!franchiseIdForInsert) {
        console.error(
          "[MENU MANAGEMENT] createCategory blocked: no franchiseId selected",
        );
        return;
      }

      const { data, error } = await supabase
        .from("categories")
        .insert({
          name: categoryName,
          franchise_id: franchiseIdForInsert,
        })
        .select()
        .single();

      get().wasCallSuccessful(
        "createCategory",
        () => {
          console.log("adding data to categories: ", data);
          MenuStore.getState().addCategory(data as Category);
        },
        error,
        data,
      );
    },

    updateCategory: async (category: Category) => {
      const { data, error } = await supabase
        .from("categories")
        .update({
          name: category.name,
        })
        .eq("category_id", category.category_id);
      get().wasCallSuccessful(
        "updateCategory",
        () => {
          MenuStore.getState().updateCategory(category);

          // update all base items in this category
          MenuStore.getState()
            .items.filter((i) => i.category_id === category.category_id)
            .forEach((item: MenuItem) => {
              get().updateBaseItem(item);
            });
        },
        error,
        data,
      );
    },

    deleteCategory: async (categoryId: number) => {
      const { data, error } = await supabase
        .from("categories")
        .delete()
        .eq("category_id", categoryId);
      get().wasCallSuccessful(
        "deleteCategory",
        () => {
          MenuStore.getState().deleteCategory(categoryId);

          // delete all base items in this category
          MenuStore.getState()
            .items.filter((i) => i.category_id === categoryId)
            .forEach((item: MenuItem) => {
              get().deleteBaseItem(item.base_item_id);
            });
        },
        error,
        data,
      );
    },

    createBaseItem: async (baseItem: Omit<MenuItem, "base_item_id">) => {
      const franchiseIdForInsert =
        LocationStore.getState().franchiseId ??
        MenuStore.getState().franchiseId;
      const { data: baseItemData, error: baseItemError } = await supabase
        .from("base_items")
        .insert({
          name: baseItem.name,
          franchise_id: franchiseIdForInsert,
          description: baseItem.description ?? null,
          category_id: baseItem.category_id,
          per_person: baseItem.per_person ?? null,
        })
        .select()
        .single();

      let created: MenuItem | null = null;

      get().wasCallSuccessful(
        "createBaseItem",
        () => {
          const newItem: MenuItem = {
            ...baseItemData!,
            variants: [],
          };
          MenuStore.getState().addItem(newItem);
          created = newItem;

          if (baseItem.variants.length > 0) {
            baseItem.variants.forEach((variant: ItemVariant) => {
              // forcing non null since callback wont run if there's an issue
              get().createItemVariant(variant, baseItemData!.base_item_id);
            });
          }
        },
        baseItemError,
        baseItemData,
      );

      return created;
    },

    updateBaseItem: async (baseItem: MenuItem) => {
      const { data, error } = await supabase
        .from("base_items")
        .update({
          name: baseItem.name,
          category_id: baseItem.category_id,
          per_person: baseItem.per_person ?? null,
          description: baseItem.description ?? null,
        })
        .eq("base_item_id", baseItem.base_item_id)
        .select();
      get().wasCallSuccessful(
        "updateBaseItem",
        () => {
          const ms = MenuStore.getState();
          const existing = ms.items.find(
            (i) => i.base_item_id === baseItem.base_item_id,
          );

          // Preserve existing variants (and their freshly created entries) while
          // updating only base-item level fields from the modal's working copy.
          const merged: MenuItem = existing
            ? {
              ...existing,
              name: baseItem.name,
              category_id: baseItem.category_id,
              per_person: baseItem.per_person ?? null,
              description: baseItem.description ?? null,
            }
            : baseItem;

          ms.updateItem(merged);

          // Still propagate single-variant price/name edits made in ItemModal
          // (e.g. the base price input for a single-variant item).
          (baseItem.variants || []).forEach((variant: ItemVariant) => {
            get().updateItemVariant(variant, baseItem.base_item_id);
          });
        },
        error,
        data,
      );
    },

    deleteBaseItem: async (baseItemId: number) => {
      const { data, error } = await supabase
        .from("items")
        .delete()
        .eq("base_item_id", baseItemId);
      get().wasCallSuccessful(
        "deleteBaseItem",
        () => {
          MenuStore.getState().deleteItem(baseItemId);

          // delete all variants
          MenuStore.getState()
            .items.find((i) => i.base_item_id === baseItemId)
            ?.variants.forEach((variant: ItemVariant) => {
              get().deleteItemVariant(variant.item_id, baseItemId);
            });
        },
        error,
        data,
      );
    },

    createItemVariant: async (itemVariant: ItemVariant, baseItemId: number) => {
      const { data, error } = await supabase
        .from("items")
        .insert({
          name: itemVariant.name,
          price: itemVariant.price,
          base_item_id: baseItemId,
        })
        .select()
        .single();

      if (!error && data && itemVariant.components && itemVariant.components.length > 0) {
        await get().syncItemComponents(data.item_id, itemVariant.components);
      }

      get().wasCallSuccessful(
        "createItemVariant",
        () => {
          if (data) {
            const newVariant: ItemVariant = {
              ...data,
              components: itemVariant.components || [],
              rules: [],
            };

            const ms = MenuStore.getState();
            ms.addVariant(newVariant, baseItemId);
          }
        },
        error,
        data,
      );
    },

    updateItemVariant: async (itemVariant: ItemVariant, baseItemId: number) => {
      const { data, error } = await supabase
        .from("items")
        .update({
          name: itemVariant.name,
          price: itemVariant.price,
        })
        .eq("item_id", itemVariant.item_id)
        .select()
        .single();

      if (!error && data) {
        await get().syncItemComponents(itemVariant.item_id, itemVariant.components || []);
      }

      get().wasCallSuccessful(
        "updateItemVariant",
        () => {
          if (data) {
            const existingVariant = MenuStore.getState()
              .items.find((i) => i.base_item_id === baseItemId)
              ?.variants.find((v) => v.item_id === data.item_id);

            const updatedVariant: ItemVariant = {
              ...data,
              components: itemVariant.components || [],
              rules: existingVariant?.rules || [],
            };
            MenuStore.getState().updateVariant(updatedVariant, baseItemId);
          }
        },
        error,
        data,
      );
    },

    deleteItemVariant: async (itemVariantId: number, baseItemId: number) => {
      const { data, error } = await supabase
        .from("items")
        .delete()
        .eq("item_id", itemVariantId);
      get().wasCallSuccessful(
        "deleteItemVariant",
        () => {
          const ms = MenuStore.getState();
          ms.deleteVariant(itemVariantId, baseItemId);
        },
        error,
        data,
      );
    },

    createRule: async (rule: Rule) => {
      console.log("[MENU MANAGEMENT] creating rule: ", rule);

      const ruleData = {
        category_id: rule.category_id,
        item_id: rule.item_id,
        base_item_id: rule.base_item_id,
        group_name: rule.group_name,
        min_selection: rule.min_selection,
        max_selection: rule.max_selection,
        included_quantity: rule.included_quantity,
      };

      const { data, error } = await supabase
        .from("item_rules")
        .insert(ruleData)
        .select()
        .single();

      if (data) {
        // insert rule components and items if original rule is successfully inserted

        const ruleComponents = rule.components?.map(
          (component: RuleComponent) => ({
            rule_id: data.rule_id,
            component_id: component.component_id,
            upcharge_price: component.upcharge_price,
          }),
        );

        const ruleItems = rule.items?.map((item: RuleItem) => ({
          rule_id: data.rule_id,
          item_id: item.item_id,
          upcharge_price: item.upcharge_price,
        }));

        const { data: ruleComponentsData, error: ruleComponentsError } =
          await supabase
            .from("rule_components")
            .insert(ruleComponents)
            .select();
        const { data: ruleItemsData, error: ruleItemsError } = await supabase
          .from("rule_items")
          .insert(ruleItems)
          .select();

        if (ruleComponentsError || ruleItemsError) {
          console.error(
            "Failed to insert rule components or items: ",
            ruleComponentsError || ruleItemsError,
          );
          get().deleteRule(data.rule_id);
        }
      }

      get().wasCallSuccessful(
        "createRule",
        () => {
          const insertedRuleId = (data as any)?.rule_id ?? rule.rule_id;
          const newRule: Rule = { ...rule, rule_id: insertedRuleId };
          const ms = MenuStore.getState();

          // Update global rules list
          ms.addRule(newRule);

          // Also update embedded rule arrays so UI that reads from items/categories sees it immediately
          if (newRule.base_item_id != null) {
            const base = ms.items.find(
              (i) => i.base_item_id === newRule.base_item_id,
            );
            if (base) {
              const existing = (base.rules || []).some(
                (r) => r.rule_id === newRule.rule_id,
              );
              if (!existing) {
                ms.updateItem({
                  ...base,
                  rules: [...(base.rules || []), newRule],
                });
              }
            }
          } else if (newRule.item_id != null) {
            // Variant-level rule: find base item containing this variant
            const base = ms.items.find((i) =>
              i.variants?.some((v) => v.item_id === newRule.item_id),
            );
            if (base) {
              const updatedVariants = base.variants.map((v) => {
                if (v.item_id !== newRule.item_id) return v;
                const existing = (v.rules || []).some(
                  (r) => r.rule_id === newRule.rule_id,
                );
                return existing
                  ? v
                  : { ...v, rules: [...(v.rules || []), newRule] };
              });
              ms.updateItem({ ...base, variants: updatedVariants });
            }
          } else if (newRule.category_id != null) {
            const cat = ms.categories.find(
              (c) => c.category_id === newRule.category_id,
            );
            if (cat) {
              const existing = (cat.rules || []).some(
                (r) => r.rule_id === newRule.rule_id,
              );
              if (!existing) {
                ms.updateCategory({
                  ...cat,
                  rules: [...(cat.rules || []), newRule],
                } as any);
              }
            }
          }
        },
        error,
        data,
      );
    },

    updateRule: async (rule: Rule) => {
      // Only send scalar rule fields to the item_rules table (arrays live in join tables)
      const ruleData = {
        category_id: rule.category_id,
        item_id: rule.item_id,
        base_item_id: rule.base_item_id,
        group_name: rule.group_name,
        min_selection: rule.min_selection,
        max_selection: rule.max_selection,
        included_quantity: rule.included_quantity,
      };

      const { data, error } = await supabase
        .from("item_rules")
        .update(ruleData)
        .eq("rule_id", rule.rule_id)
        .select()
        .single();

      // If the base rule row updated, replace its rule_components and rule_items
      if (!error && data) {
        const ruleId = (data as any).rule_id ?? rule.rule_id;

        // Prepare join-table payloads
        const ruleComponents =
          rule.components?.map((component: RuleComponent) => ({
            rule_id: ruleId,
            component_id: component.component_id,
            upcharge_price: component.upcharge_price,
          })) ?? [];

        const ruleItems =
          rule.items?.map((item: RuleItem) => ({
            rule_id: ruleId,
            item_id: item.item_id,
            upcharge_price: item.upcharge_price,
          })) ?? [];

        // Delete existing joins, then insert current state
        await supabase.from("rule_components").delete().eq("rule_id", ruleId);
        await supabase.from("rule_items").delete().eq("rule_id", ruleId);

        if (ruleComponents.length > 0) {
          await supabase.from("rule_components").insert(ruleComponents);
        }
        if (ruleItems.length > 0) {
          await supabase.from("rule_items").insert(ruleItems);
        }
      }

      get().wasCallSuccessful(
        "updateRule",
        () => {
          get()._syncLocalRule(rule, "upsert");
        },
        error,
        data,
      );
    },

    _syncLocalRule: (updatedRule: Rule, action: "upsert" | "delete") => {
      const ms = MenuStore.getState();
      const ruleId = updatedRule.rule_id;
      if (ruleId == null) return;
      const isDelete = action === "delete";

      // Sync top-level rule list
      if (isDelete) {
        ms.deleteRule(ruleId);
      } else {
        const exists = ms.rules.some((r) => r.rule_id === ruleId);
        if (exists) ms.updateRule(updatedRule);
        else ms.addRule(updatedRule);
      }

      if (updatedRule.base_item_id != null) {
        const base = ms.items.find(
          (i) => i.base_item_id === updatedRule.base_item_id,
        );
        if (base) {
          const current = base.rules || [];
          const has = current.some((r) => r.rule_id === ruleId);
          const updatedRules = isDelete
            ? current.filter((r) => r.rule_id !== ruleId)
            : has
              ? current.map((r) => (r.rule_id === ruleId ? updatedRule : r))
              : [...current, updatedRule];
          ms.updateItem({ ...base, rules: updatedRules });
        }
      } else if (updatedRule.item_id != null) {
        const base = ms.items.find((i) =>
          i.variants?.some((v) => v.item_id === updatedRule.item_id),
        );
        if (base) {
          const updatedVariants = base.variants.map((v) => {
            if (v.item_id !== updatedRule.item_id) return v;
            const current = v.rules || [];
            const has = current.some((r) => r.rule_id === ruleId);
            const updatedVariantRules = isDelete
              ? current.filter((r) => r.rule_id !== ruleId)
              : has
                ? current.map((r) => (r.rule_id === ruleId ? updatedRule : r))
                : [...current, updatedRule];
            return { ...v, rules: updatedVariantRules };
          });
          ms.updateItem({ ...base, variants: updatedVariants });
        }
      } else if (updatedRule.category_id != null) {
        const cat = ms.categories.find(
          (c) => c.category_id === updatedRule.category_id,
        );
        if (cat) {
          const current = cat.rules || [];
          const has = current.some((r) => r.rule_id === ruleId);
          const updatedCategoryRules = isDelete
            ? current.filter((r) => r.rule_id !== ruleId)
            : has
              ? current.map((r) => (r.rule_id === ruleId ? updatedRule : r))
              : [...current, updatedRule];
          ms.updateCategory({
            ...cat,
            rules: updatedCategoryRules,
          } as any);
        }
      }
    },

    deleteRule: async (ruleId: number) => {
      const currentRule = MenuStore.getState().rules.find(
        (r) => r.rule_id === ruleId,
      );

      await supabase.from("rule_components").delete().eq("rule_id", ruleId);
      await supabase.from("rule_items").delete().eq("rule_id", ruleId);

      const { data, error } = await supabase
        .from("item_rules")
        .delete()
        .eq("rule_id", ruleId);
      get().wasCallSuccessful(
        "deleteRule",
        () => {
          if (currentRule) {
            get()._syncLocalRule(currentRule, "delete");
            return;
          }

          // error here, probably should include error argument in wasCallSuccessful
          console.error("Failed to delete rule: ", error);
        },
        error,
        data,
      );
    },

    createComponent: async (component: Component) => {
      const { data, error } = await supabase
        .from("components")
        .insert(component)
        .select();
      get().wasCallSuccessful(
        "createComponent",
        () => {
          MenuStore.getState().addComponent(component);
        },
        error,
        data,
      );
    },

    updateComponent: async (component: Component) => {
      const { data, error } = await supabase
        .from("components")
        .update(component)
        .eq("component_id", component.id)
        .select();
      get().wasCallSuccessful(
        "updateComponent",
        () => {
          MenuStore.getState().updateComponent(component);
        },
        error,
        data,
      );
    },

    deleteComponent: async (componentId: number) => {
      const { data, error } = await supabase
        .from("components")
        .delete()
        .eq("component_id", componentId);
      get().wasCallSuccessful(
        "deleteComponent",
        () => {
          MenuStore.getState().deleteComponent(componentId);
        },
        error,
        data,
      );
    },

    syncItemComponents: async (itemId: number, components: Component[]) => {
      await supabase.from("item_components").delete().eq("item_id", itemId);

      if (components.length > 0) {
        const rows = components.map((c) => ({
          item_id: itemId,
          component_id: c.id,
          servings_per_item: c.servings_per_item ?? 1,
        }));
        const { error } = await supabase.from("item_components").insert(rows);
        if (error) {
          console.error("[MENU MANAGEMENT] Failed to sync item_components:", error);
          return;
        }

        // Persist measurement metadata on the component records
        for (const c of components) {
          if (c.measurement_type !== undefined) {
            await supabase
              .from("components")
              .update({
                measurement_type: c.measurement_type,
                display_unit: c.display_unit ?? null,
                serving_weight: c.serving_weight ?? null,
              })
              .eq("id", c.id);
          }
        }
      }

      // Reflect the updated components in local state
      const ms = MenuStore.getState();
      const base = ms.items.find((i) =>
        i.variants?.some((v) => v.item_id === itemId),
      );
      if (base) {
        const updatedVariants = base.variants.map((v) =>
          v.item_id === itemId ? { ...v, components } : v,
        );
        ms.updateItem({ ...base, variants: updatedVariants });
      }
    },

    listVisibilityConditionGroups: async (passedFranchiseId) => {
      const franchiseId =
        passedFranchiseId ??
        LocationStore.getState().franchiseId ??
        MenuStore.getState().franchiseId;

      if (!franchiseId) {
        console.error(
          "[MENU MANAGEMENT] listVisibilityConditionGroups blocked: no franchiseId selected",
        );
        return [];
      }

      const { data, error } = await supabase
        .from("visibility_condition_groups")
        .select("*")
        .eq("franchise_id", franchiseId)
        .order("name", { ascending: true });

      if (error) {
        console.error(
          "[MENU MANAGEMENT] Failed to list visibility condition groups",
          error,
        );
        return [];
      }

      return (data as VisibilityConditionGroup[] | null) ?? [];
    },

    createVisibilityConditionGroup: async ({ name, platform, condition }) => {
      const franchiseId =
        LocationStore.getState().franchiseId ??
        MenuStore.getState().franchiseId;

      if (!franchiseId) {
        console.error(
          "[MENU MANAGEMENT] createVisibilityConditionGroup blocked: no franchiseId selected",
        );
        return null;
      }

      if (condition) {
        validateVisibilityConditionDocument(condition);
      }

      const { data, error } = await supabase
        .from("visibility_condition_groups")
        .insert({
          franchise_id: franchiseId,
          name,
          platform,
          condition,
        })
        .select()
        .single();

      if (error) {
        console.error(
          "[MENU MANAGEMENT] Failed to create visibility condition group",
          error,
        );
        return null;
      }

      return data as VisibilityConditionGroup;
    },

    updateVisibilityConditionGroup: async (groupId, patch) => {
      if (patch.condition) {
        validateVisibilityConditionDocument(patch.condition);
      }

      const { data, error } = await supabase
        .from("visibility_condition_groups")
        .update(patch)
        .eq("id", groupId)
        .select()
        .single();

      if (error) {
        console.error(
          "[MENU MANAGEMENT] Failed to update visibility condition group",
          error,
        );
        return null;
      }

      return data as VisibilityConditionGroup;
    },

    deleteVisibilityConditionGroup: async (groupId) => {
      const { error } = await supabase
        .from("visibility_condition_groups")
        .delete()
        .eq("id", groupId);

      if (error) {
        console.error(
          "[MENU MANAGEMENT] Failed to delete visibility condition group",
          error,
        );
      }
    },

    listVisibilityAssignments: async ({
      item_id,
      base_item_id,
      category_id,
    }) => {
      if (item_id == null && base_item_id == null && category_id == null) {
        console.error(
          "[MENU MANAGEMENT] listVisibilityAssignments blocked: missing target id",
        );
        return [];
      }

      let query = supabase.from("visibility_condition_group_assignments")
        .select(`
          *,
          visibility_condition_groups (*)
        `);

      query =
        item_id != null
          ? query.eq("item_id", item_id)
          : query.is("item_id", null);

      query =
        base_item_id != null
          ? query.eq("base_item_id", base_item_id)
          : query.is("base_item_id", null);

      query =
        category_id != null
          ? query.eq("category_id", category_id)
          : query.is("category_id", null);

      const { data, error } = await query.order("id", { ascending: true });

      if (error) {
        console.error(
          "[MENU MANAGEMENT] Failed to list visibility assignments",
          error,
        );
        return [];
      }

      return (data as VisibilityConditionGroupAssignment[] | null) ?? [];
    },

    attachVisibilityConditionGroup: async (
      visibility_condition_group_id,
      effect = "exclude",
      item_id,
      base_item_id,
      category_id,
    ) => {
      if (item_id == null && base_item_id == null && category_id == null) {
        console.error(
          "[MENU MANAGEMENT] attachVisibilityConditionGroup blocked: missing target id",
        );
        return null;
      }

      let existingQuery = supabase
        .from("visibility_condition_group_assignments")
        .select(
          `
          *,
          visibility_condition_groups (*)
        `,
        )
        .eq("visibility_condition_group_id", visibility_condition_group_id);

      existingQuery =
        item_id != null
          ? existingQuery.eq("item_id", item_id)
          : existingQuery.is("item_id", null);

      existingQuery =
        base_item_id != null
          ? existingQuery.eq("base_item_id", base_item_id)
          : existingQuery.is("base_item_id", null);

      existingQuery =
        category_id != null
          ? existingQuery.eq("category_id", category_id)
          : existingQuery.is("category_id", null);

      const { data: existingRows, error: existingError } = await existingQuery
        .order("id", { ascending: true })
        .limit(1);

      if (existingError) {
        console.error(
          "[MENU MANAGEMENT] Failed to look up existing visibility assignment",
          existingError,
        );
        return null;
      }

      if (existingRows && existingRows.length > 0) {
        return existingRows[0] as VisibilityConditionGroupAssignment;
      }

      const { data, error } = await supabase
        .from("visibility_condition_group_assignments")
        .insert({
          visibility_condition_group_id,
          effect,
          item_id: item_id ?? null,
          base_item_id: base_item_id ?? null,
          category_id: category_id ?? null,
        })
        .select(
          `
          *,
          visibility_condition_groups (*)
        `,
        )
        .single();

      if (error) {
        console.error(
          "[MENU MANAGEMENT] Failed to attach visibility condition group",
          error,
        );
        return null;
      }

      return data as VisibilityConditionGroupAssignment;
    },

    updateVisibilityAssignment: async (assignmentId, patch) => {
      const { data, error } = await supabase
        .from("visibility_condition_group_assignments")
        .update(patch)
        .eq("id", assignmentId)
        .select(
          `
          *,
          visibility_condition_groups (*)
        `,
        )
        .single();

      if (error) {
        console.error(
          "[MENU MANAGEMENT] Failed to update visibility assignment",
          error,
        );
        return null;
      }

      return data as VisibilityConditionGroupAssignment;
    },

    detachVisibilityConditionGroup: async (assignmentId) => {
      const { error } = await supabase
        .from("visibility_condition_group_assignments")
        .delete()
        .eq("id", assignmentId);

      if (error) {
        console.error(
          "[MENU MANAGEMENT] Failed to detach visibility condition group",
          error,
        );
      }
    },

    clearVisibilityAssignments: async (item_id, base_item_id, category_id) => {
      if (item_id == null && base_item_id == null && category_id == null) {
        console.error(
          "[MENU MANAGEMENT] clearVisibilityAssignments blocked: missing target id",
        );
        return;
      }

      let query = supabase
        .from("visibility_condition_group_assignments")
        .delete();

      query =
        item_id != null
          ? query.eq("item_id", item_id)
          : query.is("item_id", null);

      query =
        base_item_id != null
          ? query.eq("base_item_id", base_item_id)
          : query.is("base_item_id", null);

      query =
        category_id != null
          ? query.eq("category_id", category_id)
          : query.is("category_id", null);

      const { error } = await query;

      if (error) {
        console.error(
          "[MENU MANAGEMENT] Failed to clear visibility assignments",
          error,
        );
      }
    },
  })),
);

// exports specific to jf
export const useCreateCategory = (categoryName: string) =>
  MenuManagementStore.getState().createCategory(categoryName);
export const useUpdateCategory = (category: Category) =>
  MenuManagementStore.getState().updateCategory(category);
export const useDeleteCategory = (categoryId: number) =>
  MenuManagementStore.getState().deleteCategory(categoryId);

export const useCreateBaseItem = (baseItem: Omit<MenuItem, "base_item_id">) =>
  MenuManagementStore.getState().createBaseItem(baseItem);
export const useUpdateBaseItem = (baseItem: MenuItem) =>
  MenuManagementStore.getState().updateBaseItem(baseItem);
export const useDeleteBaseItem = (baseItemId: number) =>
  MenuManagementStore.getState().deleteBaseItem(baseItemId);

export const useCreateItemVariant = (
  itemVariant: ItemVariant,
  baseItemId: number,
) => MenuManagementStore.getState().createItemVariant(itemVariant, baseItemId);
export const useUpdateItemVariant = (
  itemVariant: ItemVariant,
  baseItemId: number,
) => MenuManagementStore.getState().updateItemVariant(itemVariant, baseItemId);
export const useDeleteItemVariant = (
  itemVariantId: number,
  baseItemId: number,
) =>
  MenuManagementStore.getState().deleteItemVariant(itemVariantId, baseItemId);

export const useCreateRule = (rule: Rule) =>
  MenuManagementStore.getState().createRule(rule);
export const useUpdateRule = (rule: Rule) =>
  MenuManagementStore.getState().updateRule(rule);
export const useDeleteRule = (ruleId: number) =>
  MenuManagementStore.getState().deleteRule(ruleId);

export const useCreateComponent = (component: Component) =>
  MenuManagementStore.getState().createComponent(component);
export const useUpdateComponent = (component: Component) =>
  MenuManagementStore.getState().updateComponent(component);
export const useDeleteComponent = (componentId: number) =>
  MenuManagementStore.getState().deleteComponent(componentId);

export const useMenuManagementStore = () => MenuManagementStore;

// exports from universal store (data access)
export const useGetMenu = () => MenuStore((state) => state.items);
export const useGetCategories = () => MenuStore((state) => state.categories);
export const useGetRules = () => MenuStore((state) => state.rules);
export const useGetComponents = () => MenuStore((state) => state.components);

export default MenuManagementStore;
