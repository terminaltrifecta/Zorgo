import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CreateComponentPayload,
  CreateItemPayload,
  CreateModificationPayload,
} from "../types";

/**
 * Inserts a new component into the components table.
 */
export async function createComponent(
  supabase: SupabaseClient,
  payload: CreateComponentPayload
) {
  const { data, error } = await supabase
    .from("components")
    .insert({
      franchise_id: payload.franchise_id,
      name: payload.name,
      component_type_id: payload.component_type_id,
      serving_weight: payload.serving_weight || null,
      price_per_serving: payload.price_per_serving || null,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

/**
 * Creates a new base item and links it to components.
 * Uses the base_items and items tables with item_components linking.
 */
export async function createItem(
  supabase: SupabaseClient,
  payload: CreateItemPayload
) {
  // First, create the base item
  const { data: baseItem, error: baseItemError } = await supabase
    .from("base_items")
    .insert({
      franchise_id: payload.franchise_id,
      name: payload.name,
      category_id: payload.category_id || null,
      status_id: 1, // Active status
    })
    .select("item_id")
    .single();

  if (baseItemError)
    throw new Error(`Failed to create base item: ${baseItemError.message}`);

  // Create the item variant
  const { data: item, error: itemError } = await supabase
    .from("items")
    .insert({
      item_id: baseItem.item_id,
      name: payload.name,
      price: payload.price || null,
      status_id: 1, // Active status
    })
    .select()
    .single();

  if (itemError) {
    // Rollback base item if variant creation fails
    await supabase.from("base_items").delete().eq("item_id", baseItem.item_id);
    throw new Error(`Failed to create item variant: ${itemError.message}`);
  }

  // Link item to components using item_components table
  if (payload.component_ids && payload.component_ids.length > 0) {
    const componentLinks = payload.component_ids.map((component_id) => ({
      item_id: baseItem.item_id,
      component_id: component_id,
      servings_per_item: 1, // Default to 1 serving per item
    }));

    const { error: linkError } = await supabase
      .from("item_components")
      .insert(componentLinks);

    if (linkError) {
      // Rollback both item and base item
      await supabase
        .from("items")
        .delete()
        .eq("item_variant_id", item.item_variant_id);
      await supabase
        .from("base_items")
        .delete()
        .eq("item_id", baseItem.item_id);
      throw new Error(`Failed to link components: ${linkError.message}`);
    }
  }

  return {
    base_item_id: baseItem.item_id,
    item_variant_id: item.item_variant_id,
    name: item.name,
    price: item.price,
  };
}

/**
 * Creates a new modification rule with options.
 * Uses item_rules and item_rule_options tables.
 */
export async function createModification(
  supabase: SupabaseClient,
  payload: CreateModificationPayload
) {
  // Create the rule
  const { data: rule, error: ruleError } = await supabase
    .from("item_rules")
    .insert({
      category_id: payload.category_id || null,
      item_id: payload.item_id || null,
      group_name: payload.group_name,
      min_selection: payload.min_selection,
      max_selection: payload.max_selection,
      included_quantity: payload.included_quantity,
    })
    .select("rule_id")
    .single();

  if (ruleError)
    throw new Error(`Failed to create modification rule: ${ruleError.message}`);

  // Create the rule options
  if (payload.options && payload.options.length > 0) {
    const ruleOptions = payload.options.map((option) => ({
      rule_id: rule.rule_id,
      component_id: option.component_id,
      upcharge_price: option.upcharge_price || null,
    }));

    const { error: optionsError } = await supabase
      .from("item_rule_options")
      .insert(ruleOptions);

    if (optionsError) {
      // Rollback the rule if options creation fails
      await supabase.from("item_rules").delete().eq("rule_id", rule.rule_id);
      throw new Error(`Failed to create rule options: ${optionsError.message}`);
    }
  }

  return {
    rule_id: rule.rule_id,
    group_name: payload.group_name,
    options_count: payload.options.length,
  };
}
