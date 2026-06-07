import type { SupabaseClient } from "@supabase/supabase-js";
import type {
	Category,
	Component,
	ItemVariant,
	MenuItem,
	OrderItem,
	Rule,
} from "../interfaces";
import { supabase as defaultSupabase } from "./supabase";

export interface FranchiseMenu {
	items: MenuItem[];
	categories: Category[];
	components: Component[];
	rules: Rule[];
}

export async function getRemoteMenuLastUpdated(
	supabaseOverride: SupabaseClient = defaultSupabase,
): Promise<Date> {
	const { data, error } = await supabaseOverride
		.from("items")
		.select("updated_at")
		.order("updated_at", { ascending: false })
		.limit(1)
		.single();

	if (error) {
		throw new Error("error getting menu last updated");
	}

	if (!data || !data.updated_at) {
		return new Date(0);
	}

	return new Date(data.updated_at as unknown as string);
}

export async function fetchFranchiseMenu(
	supabaseClient: SupabaseClient,
	franchiseId: number,
): Promise<FranchiseMenu> {
	const { data: baseItemData, error: baseItemError } = await supabaseClient
		.from("base_items")
		.select("*")
		.eq("franchise_id", franchiseId);

	if (baseItemError || !baseItemData) {
		throw new Error("error getting base item data");
	}

	const baseItemIds: number[] = baseItemData.map(
		(baseItem: any) => baseItem.base_item_id,
	);

	const { data: rawMenuItemData, error: menuItemError } = await supabaseClient
		.from("items")
		.select("*")
		.in("base_item_id", baseItemIds);

	if (menuItemError || !rawMenuItemData) {
		throw new Error("error getting menu item data");
	}

	const { data: categoryData, error: categoryError } = await supabaseClient
		.from("categories")
		.select("*")
		.eq("franchise_id", franchiseId);

	if (categoryError || !categoryData) {
		throw new Error("error refreshing category data");
	}

	const itemIds = rawMenuItemData.map((item: any) => item.item_id);
	const { data: componentData, error: componentError } = await supabaseClient
		.from("item_components")
		.select("components(*), item_id, servings_per_item")
		.in("item_id", itemIds);

	if (componentError || !componentData) {
		throw new Error("error getting component data");
	}

	const components = componentData.map((component: any) => ({
		servings_per_item: component.servings_per_item,
		is_base: component.components?.is_base,
		price_per_serving: component.components?.price_per_serving,
		serving_weight: component.components?.serving_weight,
		component_type_id: component.components?.component_type_id,
		id: component.components?.id,
		name: component.components?.name,
		item_id: component.item_id,
	})) as Component[];

	const categoryIds = categoryData.map((category: any) => category.category_id);
	const orFilter = [
		`item_id.in.(${itemIds.length > 0 ? itemIds.join(",") : -1})`,
		`base_item_id.in.(${baseItemIds.length > 0 ? baseItemIds.join(",") : -1})`,
		`category_id.in.(${categoryIds.length > 0 ? categoryIds.join(",") : -1})`,
	].join(",");

	const { data: rulesData, error: rulesError } = await supabaseClient
		.from("item_rules")
		.select(
			`
            rule_id,
            category_id,
            item_id,
            base_item_id,
            group_name,
            min_selection,
            max_selection,
            included_quantity,
            rule_components (
              component_id,
              upcharge_price,
              components (
                  name
              )
            ),
            rule_items (
              item_id,
              upcharge_price,
              items (
                item_id,
                name
              )
            )
        `,
		)
		.or(orFilter);

	if (rulesError) {
		throw new Error("error getting rule data");
	}

	const rules =
		rulesData?.map((rule: any) => ({
			rule_id: rule.rule_id,
			group_name: rule.group_name,
			min_selection: rule.min_selection,
			max_selection: rule.max_selection,
			included_quantity: rule.included_quantity,
			item_id: rule.item_id,
			base_item_id: rule.base_item_id,
			category_id: rule.category_id,
			components:
				rule.rule_components?.map((ruleComponent: any) => ({
					component_id: ruleComponent.component_id,
					name: ruleComponent.components?.name || "",
					upcharge_price: ruleComponent.upcharge_price || 0,
				})) || [],
			items:
				rule.rule_items?.map((ruleItem: any) => ({
					item_id: ruleItem.item_id,
					name: ruleItem.items?.name || "",
					upcharge_price: ruleItem.upcharge_price || 0,
				})) || [],
		})) || [];

	const menuItemData = rawMenuItemData.map((item: any) => ({
		...item,
		rules: rules.filter((rule: Rule) => rule.item_id === item.item_id),
		components: components.filter(
			(component: Component) => component.item_id === item.item_id,
		),
		category_id: item.base_items?.category_id,
		franchise_id: item.base_items?.franchise_id,
	}));

	const items: MenuItem[] = baseItemData.map((baseItem: any) => ({
		...baseItem,
		variants: menuItemData.filter(
			(item: any) => item.base_item_id === baseItem.base_item_id,
		),
		rules: rules.filter(
			(rule: Rule) => rule.base_item_id === baseItem.base_item_id,
		),
	}));

	const categories = categoryData.map((category: any) => ({
		...category,
		rules: rules.filter(
			(rule: Rule) => rule.category_id === category.category_id,
		),
	})) as Category[];

	return {
		items,
		categories,
		components,
		rules,
	};
}

export async function getMenu(
	franchiseId: number,
	supabaseOverride: SupabaseClient = defaultSupabase,
): Promise<FranchiseMenu> {
	return fetchFranchiseMenu(supabaseOverride, franchiseId);
}

export function findMenuVariant(
	menuItems: MenuItem[],
	input: { itemId: number; baseItemId?: number | null },
): { menuItem: MenuItem; variant: ItemVariant } | null {
	for (const menuItem of menuItems) {
		if (
			typeof input.baseItemId === "number" &&
			menuItem.base_item_id !== input.baseItemId
		) {
			continue;
		}

		const variant = menuItem.variants.find(
			(candidate) => candidate.item_id === input.itemId,
		);
		if (variant) {
			return { menuItem, variant };
		}
	}

	if (typeof input.baseItemId !== "number") {
		return null;
	}

	const menuItem = menuItems.find(
		(candidate) => candidate.base_item_id === input.baseItemId,
	);
	const variant = menuItem?.variants.find(
		(candidate) => candidate.item_id === input.itemId,
	);

	return menuItem && variant ? { menuItem, variant } : null;
}

export function createOrderItemFromVariant(
	variant: ItemVariant,
	overrides: Partial<OrderItem> = {},
): OrderItem {
	return {
		item_id: variant.item_id,
		name: variant.name,
		quantity: 1,
		price: variant.price,
		components: (variant.components || []).map((component) => ({
			...component,
			quantity_servings: component.servings_per_item ?? 1,
		})),
		selections: [],
		comments: "",
		...overrides,
	};
}
