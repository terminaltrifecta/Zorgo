import { Category, MenuItem, ItemVariant, Rule, Component, supabase } from "@zorgo";
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { StateCreator } from "zustand";
import { PostgrestError } from "@supabase/supabase-js";
import { MenuState } from "@zorgo/universal/store/MenuStore";
import UniversalMenuStore from "@zorgo/universal/store/MenuStore";

interface MenuManagementSlice {

	wasCallSuccessful: (
		functionName: string,
		callback: (data: any) => void,
		error?: PostgrestError | null,
		data?: any
	) => void;
	// all async functions

	// categories
	createCategory: (category: Category) => Promise<void>;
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
	createItemVariant: (itemVariant: ItemVariant, baseItemId: number) => Promise<void>;
	updateItemVariant: (itemVariant: ItemVariant, baseItemId: number) => Promise<void>;
	deleteItemVariant: (itemVariantId: number, baseItemId: number) => Promise<void>;

	// rules

	createRule: (rule: Rule) => Promise<void>;
	updateRule: (rule: Rule) => Promise<void>;
	deleteRule: (ruleId: number) => Promise<void>;

	// components
	createComponent: (component: Component) => Promise<void>;
	updateComponent: (component: Component) => Promise<void>;
	deleteComponent: (componentId: number) => Promise<void>;
}

const MenuStore = create<MenuState & MenuManagementSlice>()(
	immer((set, get) => ({

		// initializes this file as an extension of the menu store
		...UniversalMenuStore.getState(),

		// since we're mounting this to the menu slice, in the callback
		// parameter, we'll call a function that adds data locally
		// i.e. on success of createCategory, the callback will be addCategory() in the menustore
		wasCallSuccessful: (functionName, callback, error, data) => {
			if (error || data === null) {
				console.log(`[MENU MANAGEMENT] Error in ${functionName}:`);
				error && console.log("postgres error: " + JSON.stringify(error, null, 2));
				data === null && console.log("empty data returned");
			} else {
				console.log(`[MENU MANAGEMENT] Success in ${functionName}`);
				callback(data);  // Pass data TO the callback
			}
		},

		createCategory: async (category: Category) => {
			const { data, error } = await supabase.from("categories").insert(category).select();
			get().wasCallSuccessful("createCategory", () => { get().addCategory(category); }, error, data);
		},

		updateCategory: async (category: Category) => {
			const { data, error } = await supabase.from("categories").update(category).eq("category_id", category.category_id);
			get().wasCallSuccessful("updateCategory", () => { get().updateCategory(category); }, error, data);
		},

		deleteCategory: async (categoryId: number) => {
			const { data, error } = await supabase.from("categories").delete().eq("category_id", categoryId);
			get().wasCallSuccessful("deleteCategory", () => { get().deleteCategory(categoryId); }, error, data);
		},

		createBaseItem: async (baseItem: MenuItem) => {
			const { data, error } = await supabase.from("base_items").insert(baseItem).select();
			get().wasCallSuccessful("createBaseItem", () => { get().addItem(baseItem); }, error, data);
		},

		updateBaseItem: async (baseItem: MenuItem) => {
			const { data, error } = await supabase.from("base_items").update(baseItem).eq("base_item_id", baseItem.base_item_id).select();
			get().wasCallSuccessful("updateBaseItem", () => { get().updateItem(baseItem); }, error, data);
		},

		deleteBaseItem: async (baseItemId: number) => {
			const { data, error } = await supabase.from("base_items").delete().eq("base_item_id", baseItemId);
			get().wasCallSuccessful("deleteBaseItem", () => { get().deleteItem(baseItemId); }, error, data);
		},

		createItemVariant: async (itemVariant: ItemVariant, baseItemId: number) => {
			const { data, error } = await supabase.from("item_variants").insert(itemVariant).select();
			get().wasCallSuccessful("createItemVariant", () => { get().addVariant(itemVariant, baseItemId); }, error, data);
		},

		updateItemVariant: async (itemVariant: ItemVariant, baseItemId: number) => {
			const { data, error } = await supabase.from("item_variants").update(itemVariant).eq("item_id", itemVariant.item_id).select();
			get().wasCallSuccessful("updateItemVariant", () => { get().updateVariant(itemVariant, baseItemId); }, error, data);
		},

		deleteItemVariant: async (itemVariantId: number, baseItemId: number) => {
			const { data, error } = await supabase.from("item_variants").delete().eq("item_variant_id", itemVariantId);
			get().wasCallSuccessful("deleteItemVariant", () => { get().deleteVariant(itemVariantId, baseItemId); }, error, data);
		},

		createRule: async (rule: Rule) => {
			const { data, error } = await supabase.from("rules").insert(rule).select();
			get().wasCallSuccessful("createRule", () => { get().addRule(rule); }, error, data);
		},

		updateRule: async (rule: Rule) => {
			const { data, error } = await supabase.from("rules").update(rule).eq("rule_id", rule.rule_id).select();
			get().wasCallSuccessful("updateRule", () => { get().updateRule(rule); }, error, data);
		},

		deleteRule: async (ruleId: number) => {
			const { data, error } = await supabase.from("rules").delete().eq("rule_id", ruleId);
			get().wasCallSuccessful("deleteRule", () => { get().deleteRule(ruleId); }, error, data);
		},

		createComponent: async (component: Component) => {
			const { data, error } = await supabase.from("components").insert(component).select();
			get().wasCallSuccessful("createComponent", () => { get().addComponent(component); }, error, data);
		},

		updateComponent: async (component: Component) => {
			const { data, error } = await supabase.from("components").update(component).eq("component_id", component.component_id).select();
			get().wasCallSuccessful("updateComponent", () => { get().updateComponent(component); }, error, data);
		},

		deleteComponent: async (componentId: number) => {
			const { data, error } = await supabase.from("components").delete().eq("component_id", componentId);
			get().wasCallSuccessful("deleteComponent", () => { get().deleteComponent(componentId); }, error, data);
		},

	})));