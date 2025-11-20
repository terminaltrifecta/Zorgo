import {
  Category,
  MenuItem,
  ItemVariant,
  Rule,
  Component,
  supabase,
} from "@zorgo";
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { PostgrestError } from "@supabase/supabase-js";
import UniversalMenuStore from "@zorgo/universal/store/MenuStore";

interface MenuManagementState {
  wasCallSuccessful: (
    functionName: string,
    callback: (data: any) => void,
    error?: PostgrestError | null,
    data?: any
  ) => void;
  // all async functions

  // categories
  createCategory: (categoryName: string) => Promise<void>;
  updateCategory: (category: Category) => Promise<void>;
  deleteCategory: (categoryId: number) => Promise<void>;

  // base items
  // creates a base item with no children
  createBaseItem: (baseItem: MenuItem) => Promise<void>;
  updateBaseItem: (baseItem: MenuItem) => Promise<void>;

  // deletes base item and ALL children
  deleteBaseItem: (baseItemId: number) => Promise<void>;

  // item variants

  // creates on behalf of a base item
  createItemVariant: (
    itemVariant: ItemVariant,
    baseItemId: number
  ) => Promise<void>;
  updateItemVariant: (
    itemVariant: ItemVariant,
    baseItemId: number
  ) => Promise<void>;
  deleteItemVariant: (
    itemVariantId: number,
    baseItemId: number
  ) => Promise<void>;

  // rules

  createRule: (rule: Rule) => Promise<void>;
  updateRule: (rule: Rule) => Promise<void>;
  deleteRule: (ruleId: number) => Promise<void>;

  // components
  createComponent: (component: Component) => Promise<void>;
  updateComponent: (component: Component) => Promise<void>;
  deleteComponent: (componentId: number) => Promise<void>;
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
      const { data, error } = await supabase
        .from("categories")
        .insert({
          name: categoryName,
          franchise_id: UniversalMenuStore.getState().franchise_id,
        })
        .select()
        .single();

      get().wasCallSuccessful(
        "createCategory",
        () => {
          console.log("adding data to categories: ", data);
          UniversalMenuStore.getState().addCategory(data as Category);
        },
        error,
        data
      );
    },

    updateCategory: async (category: Category) => {
      const { data, error } = await supabase
        .from("categories")
        .update(category)
        .eq("category_id", category.category_id);
      get().wasCallSuccessful(
        "updateCategory",
        () => {
          UniversalMenuStore.getState().updateCategory(category);
        },
        error,
        data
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
          UniversalMenuStore.getState().deleteCategory(categoryId);
        },
        error,
        data
      );
    },

    createBaseItem: async (baseItem: MenuItem) => {
      const { data: baseItemData, error: baseItemError } = await supabase
        .from("base_items")
        .insert({
          franchise_id: UniversalMenuStore.getState().franchise_id,
          name: baseItem.name,
          category_id: baseItem.category_id,
        })
        .select();

      get().wasCallSuccessful(
        "createBaseItem",
        () => {
          if (baseItem.variants.length > 0) {
            baseItem.variants.forEach((variant: ItemVariant) => {
              get().createItemVariant(variant, baseItem.base_item_id);
            });
          }
          UniversalMenuStore.getState().addItem(baseItem);
        },
        baseItemError,
        baseItemData
      );
    },

    updateBaseItem: async (baseItem: MenuItem) => {
      const { data, error } = await supabase
        .from("base_items")
        .update(baseItem)
        .eq("base_item_id", baseItem.base_item_id)
        .select();
      get().wasCallSuccessful(
        "updateBaseItem",
        () => {
          UniversalMenuStore.getState().updateItem(baseItem);
        },
        error,
        data
      );
    },

    deleteBaseItem: async (baseItemId: number) => {
      const { data, error } = await supabase
        .from("base_items")
        .delete()
        .eq("base_item_id", baseItemId);
      get().wasCallSuccessful(
        "deleteBaseItem",
        () => {
          UniversalMenuStore.getState().deleteItem(baseItemId);
        },
        error,
        data
      );
    },

    createItemVariant: async (itemVariant: ItemVariant, baseItemId: number) => {
      const { data, error } = await supabase
        .from("item_variants")
        .insert(itemVariant)
        .select();
      get().wasCallSuccessful(
        "createItemVariant",
        () => {
          UniversalMenuStore.getState().addVariant(itemVariant, baseItemId);
        },
        error,
        data
      );
    },

    updateItemVariant: async (itemVariant: ItemVariant, baseItemId: number) => {
      const { data, error } = await supabase
        .from("item_variants")
        .update(itemVariant)
        .eq("item_id", itemVariant.item_id)
        .select();
      get().wasCallSuccessful(
        "updateItemVariant",
        () => {
          UniversalMenuStore.getState().updateVariant(itemVariant, baseItemId);
        },
        error,
        data
      );
    },

    deleteItemVariant: async (itemVariantId: number, baseItemId: number) => {
      const { data, error } = await supabase
        .from("item_variants")
        .delete()
        .eq("item_variant_id", itemVariantId);
      get().wasCallSuccessful(
        "deleteItemVariant",
        () => {
          UniversalMenuStore.getState().deleteVariant(
            itemVariantId,
            baseItemId
          );
        },
        error,
        data
      );
    },

    createRule: async (rule: Rule) => {
      const { data, error } = await supabase
        .from("rules")
        .insert(rule)
        .select();
      get().wasCallSuccessful(
        "createRule",
        () => {
          UniversalMenuStore.getState().addRule(rule);
        },
        error,
        data
      );
    },

    updateRule: async (rule: Rule) => {
      const { data, error } = await supabase
        .from("rules")
        .update(rule)
        .eq("rule_id", rule.rule_id)
        .select();
      get().wasCallSuccessful(
        "updateRule",
        () => {
          UniversalMenuStore.getState().updateRule(rule);
        },
        error,
        data
      );
    },

    deleteRule: async (ruleId: number) => {
      const { data, error } = await supabase
        .from("rules")
        .delete()
        .eq("rule_id", ruleId);
      get().wasCallSuccessful(
        "deleteRule",
        () => {
          UniversalMenuStore.getState().deleteRule(ruleId);
        },
        error,
        data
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
          UniversalMenuStore.getState().addComponent(component);
        },
        error,
        data
      );
    },

    updateComponent: async (component: Component) => {
      const { data, error } = await supabase
        .from("components")
        .update(component)
        .eq("component_id", component.component_id)
        .select();
      get().wasCallSuccessful(
        "updateComponent",
        () => {
          UniversalMenuStore.getState().updateComponent(component);
        },
        error,
        data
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
          UniversalMenuStore.getState().deleteComponent(componentId);
        },
        error,
        data
      );
    },
  }))
);

// exports specific to jf
export const useCreateCategory = (categoryName: string) =>
  MenuManagementStore.getState().createCategory(categoryName);
export const useUpdateCategory = (category: Category) =>
  MenuManagementStore.getState().updateCategory(category);
export const useDeleteCategory = (categoryId: number) =>
  MenuManagementStore.getState().deleteCategory(categoryId);

export const useCreateBaseItem = (baseItem: MenuItem) =>
  MenuManagementStore.getState().createBaseItem(baseItem);
export const useUpdateBaseItem = (baseItem: MenuItem) =>
  MenuManagementStore.getState().updateBaseItem(baseItem);
export const useDeleteBaseItem = (baseItemId: number) =>
  MenuManagementStore.getState().deleteBaseItem(baseItemId);

export const useCreateItemVariant = (
  itemVariant: ItemVariant,
  baseItemId: number
) => MenuManagementStore.getState().createItemVariant(itemVariant, baseItemId);
export const useUpdateItemVariant = (
  itemVariant: ItemVariant,
  baseItemId: number
) => MenuManagementStore.getState().updateItemVariant(itemVariant, baseItemId);
export const useDeleteItemVariant = (
  itemVariantId: number,
  baseItemId: number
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
export const useGetMenu = () => UniversalMenuStore((state) => state.items);
export const useGetCategories = () =>
  UniversalMenuStore((state) => state.categories);
export const useGetRules = () => UniversalMenuStore((state) => state.rules);
export const useGetComponents = () =>
  UniversalMenuStore((state) => state.components);

export default MenuManagementStore;
