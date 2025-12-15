import {
	Category,
	MenuItem,
	ItemVariant,
	Rule,
	ItemComponent,
	supabase,
	AuthStore,
	RuleComponent,
	RuleItem,
} from "@zorgo";
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { PostgrestError } from "@supabase/supabase-js";
import MenuStore from "@zorgo/universal/store/MenuStore";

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

	// did you know that there is an Omit type that lets you type something without a certain property?
	createBaseItem: (baseItem: Omit<MenuItem, "base_item_id">) => Promise<void>;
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
	createComponent: (component: ItemComponent) => Promise<void>;
	updateComponent: (component: ItemComponent) => Promise<void>;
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
					franchise_id: AuthStore.getState().franchiseId,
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
					MenuStore.getState().updateCategory(category);

					// update all base items in this category
					MenuStore.getState()
						.items.filter((i) => i.category_id === category.category_id)
						.forEach((item: MenuItem) => {
							get().updateBaseItem(item);
						});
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
					MenuStore.getState().deleteCategory(categoryId);

					// delete all base items in this category
					MenuStore.getState()
						.items.filter((i) => i.category_id === categoryId)
						.forEach((item: MenuItem) => {
							get().deleteBaseItem(item.base_item_id);
						});
				},
				error,
				data
			);
		},

		createBaseItem: async (baseItem: Omit<MenuItem, "base_item_id">) => {
			const { data: baseItemData, error: baseItemError } = await supabase
				.from("base_items")
				.insert({
					name: baseItem.name,
					franchise_id: AuthStore.getState().franchiseId,
					category_id: baseItem.category_id,
				})
				.select()
				.single();

			get().wasCallSuccessful(
				"createBaseItem",
				() => {
					const newItem: MenuItem = {
						...baseItemData!,
						variants: [],
					};
					MenuStore.getState().addItem(newItem);

					if (baseItem.variants.length > 0) {
						baseItem.variants.forEach((variant: ItemVariant) => {
							// forcing non null since callback wont run if there's an issue
							get().createItemVariant(variant, baseItemData!.base_item_id);
						});
					}
				},
				baseItemError,
				baseItemData
			);
		},

		updateBaseItem: async (baseItem: MenuItem) => {
			const { data, error } = await supabase
				.from("base_items")
				.update({
					name: baseItem.name,
					category_id: baseItem.category_id,
				})
				.eq("base_item_id", baseItem.base_item_id)
				.select();
			get().wasCallSuccessful(
				"updateBaseItem",
				() => {
					MenuStore.getState().updateItem(baseItem);
					// update all variants
					baseItem.variants.forEach((variant: ItemVariant) => {
						get().updateItemVariant(variant, baseItem.base_item_id);
					});
				},
				error,
				data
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
				data
			);
		},

		createItemVariant: async (itemVariant: ItemVariant, baseItemId: number) => {
			const { data, error } = await supabase
				.from("items")
				.insert({
					name: itemVariant.name,
					price: itemVariant.price,
					base_item_id: baseItemId,
				}) // gotta add support for components soon
				.select()
				.single();
			get().wasCallSuccessful(
				"createItemVariant",
				() => {
					if (data) {
						const newVariant: ItemVariant = {
							...data,
							components: [],
							rules: [],
						};
						MenuStore.getState().addVariant(newVariant, baseItemId);
					}
				},
				error,
				data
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
			get().wasCallSuccessful(
				"updateItemVariant",
				() => {
					if (data) {
						const existingVariant = MenuStore.getState()
							.items.find((i) => i.base_item_id === baseItemId)
							?.variants.find((v) => v.item_id === data.item_id);

						const updatedVariant: ItemVariant = {
							...data,
							components: existingVariant?.components || [],
							rules: existingVariant?.rules || [],
						};
						MenuStore.getState().updateVariant(updatedVariant, baseItemId);
					}
				},
				error,
				data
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
					MenuStore.getState().deleteVariant(itemVariantId, baseItemId);
				},
				error,
				data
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
					})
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
						ruleComponentsError || ruleItemsError
					);
					get().deleteRule(data.rule_id);
				}
			}

			get().wasCallSuccessful(
				"createRule",
				() => {
					MenuStore.getState().addRule(rule);
				},
				error,
				data
			);
		},

		updateRule: async (rule: Rule) => {
			const { data, error } = await supabase
				.from("item_rules")
				.update(rule)
				.eq("rule_id", rule.rule_id)
				.select();
			get().wasCallSuccessful(
				"updateRule",
				() => {
					MenuStore.getState().updateRule(rule);
				},
				error,
				data
			);
		},

		deleteRule: async (ruleId: number) => {
			const { data, error } = await supabase
				.from("item_rules")
				.delete()
				.eq("rule_id", ruleId);
			get().wasCallSuccessful(
				"deleteRule",
				() => {
					MenuStore.getState().deleteRule(ruleId);
				},
				error,
				data
			);
		},

		createComponent: async (component: ItemComponent) => {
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
				data
			);
		},

		updateComponent: async (component: ItemComponent) => {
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
					MenuStore.getState().deleteComponent(componentId);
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

export const useCreateBaseItem = (baseItem: Omit<MenuItem, "base_item_id">) =>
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

export const useCreateComponent = (component: ItemComponent) =>
	MenuManagementStore.getState().createComponent(component);
export const useUpdateComponent = (component: ItemComponent) =>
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
