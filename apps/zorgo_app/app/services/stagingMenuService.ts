import { supabase } from "../supabase/supabase";
import { Component } from "../interfaces";

// Staging-specific interfaces based on the schema
export interface StagingBaseItem {
  base_item_id: number;
  franchise_id: number;
  name: string;
  created_at: string;
  status_id: number;
  category_id: number;
}

export interface StagingItem {
  item_id: number;
  base_item_id: number;
  name: string;
  price: number;
  status_id: number;
  image?: string[];
}

export interface StagingItemRule {
  rule_id: number;
  category_id?: number;
  item_id?: number;
  group_name: string;
  min_selection: number;
  max_selection: number;
  included_quantity: number;
}

export interface StagingItemRuleOption {
  option_id: number;
  rule_id: number;
  component_id: number;
  upcharge_price?: number;
}

export interface StagingMenuItemComplete {
  base_item_id: number;
  franchise_id: number;
  name: string;
  category_id: number;
  status_id: number;
  variants: StagingItem[];
  rules: Array<
    StagingItemRule & {
      options: Array<
        StagingItemRuleOption & {
          component: Component;
        }
      >;
    }
  >;
}

/**
 * Fetch all base items with their rules and component options from staging schema
 */
export async function fetchCompleteMenuItems(
  franchiseId: number
): Promise<StagingMenuItemComplete[]> {
  console.log(
    `\n🚀 [fetchCompleteMenuItems] Starting fetch for franchise ${franchiseId}`
  );
  const startTime = Date.now();

  try {
    // 1. Fetch base items
    console.log(`📋 [Step 1/6] Fetching base items...`);
    console.log(`   Parameters: { franchise_id: ${franchiseId} }`);

    const { data: baseItems, error: baseItemsError } = await supabase
      .schema("public")
      .from("base_items")
      .select("*")
      .eq("franchise_id", franchiseId);

    if (baseItemsError) {
      console.error(`❌ [Step 1/6] Base items fetch failed:`, baseItemsError);
      throw baseItemsError;
    }

    console.log(`✅ [Step 1/6] Base items fetched successfully:`);
    console.log(`   Count: ${baseItems?.length || 0}`);
    console.log(
      `   Items:`,
      baseItems?.map((item) => ({
        id: item.base_item_id,
        name: item.name,
      })) || []
    );

    if (!baseItems || baseItems.length === 0) {
      console.warn(
        `⚠️  [fetchCompleteMenuItems] No base items found for franchise ${franchiseId}`
      );
      return [];
    }

    const baseItemIds = baseItems.map((item) => item.base_item_id);
    console.log(`📝 Base item IDs extracted: [${baseItemIds.join(", ")}]`);

    // 2. Fetch item variants for each base item
    console.log(`\n🔄 [Step 2/6] Fetching item variants...`);
    console.log(`   Parameters: { base_item_id: [${baseItemIds.join(", ")}] }`);

    const { data: items, error: itemsError } = await supabase
      .schema("public")
      .from("items")
      .select("*")
      .in("base_item_id", baseItemIds);

    if (itemsError) {
      console.error(`❌ [Step 2/6] Item variants fetch failed:`, itemsError);
      throw itemsError;
    }

    console.log(`✅ [Step 2/6] Item variants fetched successfully:`);
    console.log(`   Count: ${items?.length || 0}`);
    console.log(
      `   Items:`,
      items?.map((item) => ({
        id: item.item_id,
        name: item.name,
        price: item.price,
      })) || []
    );

    // 3. Fetch item rules for each item
    const itemIds = items?.map((item) => item.item_id) || [];
    console.log(`\n📐 [Step 3/6] Fetching item rules...`);
    console.log(`   Parameters: { item_id: [${itemIds.join(", ")}] }`);

    const { data: rules, error: rulesError } = await supabase
      .schema("public")
      .from("item_rules")
      .select("*")
      .in("item_id", itemIds);

    if (rulesError) {
      console.error(`❌ [Step 3/6] Item rules fetch failed:`, rulesError);
      throw rulesError;
    }

    console.log(`✅ [Step 3/6] Item rules fetched successfully:`);
    console.log(`   Count: ${rules?.length || 0}`);
    console.log(
      `   Rules:`,
      rules?.map((rule) => ({
        id: rule.rule_id,
        group: rule.group_name,
        min: rule.min_selection,
        max: rule.max_selection,
      })) || []
    );

    // 4. Fetch rule options for each rule
    const ruleIds = rules?.map((rule) => rule.rule_id) || [];
    console.log(`\n⚙️  [Step 4/6] Fetching rule options...`);
    console.log(`   Parameters: { rule_id: [${ruleIds.join(", ")}] }`);

    let ruleOptions: any[] = [];
    
    // Skip query if no rule IDs to prevent empty array query errors
    if (ruleIds.length === 0) {
      console.log(`⚠️  [Step 4/6] No rule IDs to query, skipping rule options fetch`);
      ruleOptions = [];
    } else {
      try {
        const { data: ruleOptionsData, error: ruleOptionsError } = await supabase
          .schema("public")
          .from("item_rule_options")
          .select("*")
          .in("rule_id", ruleIds);

        if (ruleOptionsError) {
          // Check if it's a "table doesn't exist" error
          if (ruleOptionsError.code === "42P01") {
            console.warn(
              `⚠️  [Step 4/6] Table 'item_rule_options' doesn't exist in schema, continuing without rule options`
            );
            ruleOptions = [];
          } else {
            console.error(
              `❌ [Step 4/6] Rule options fetch failed:`,
              ruleOptionsError
            );
            throw ruleOptionsError;
          }
        } else {
          ruleOptions = ruleOptionsData || [];
        }
      } catch (err: any) {
        if (err.code === "42P01") {
          console.warn(
            `⚠️  [Step 4/6] Table 'item_rule_options' doesn't exist in schema, continuing without rule options`
          );
          ruleOptions = [];
        } else {
          throw err;
        }
      }
    }

    console.log(`✅ [Step 4/6] Rule options handled successfully:`);
    console.log(`   Count: ${ruleOptions?.length || 0}`);
    console.log(
      `   Options:`,
      ruleOptions?.map((option) => ({
        id: option.option_id,
        rule_id: option.rule_id,
        component_id: option.component_id,
        upcharge: option.upcharge_price,
      })) || []
    );

    // 5. Fetch component data for the options
    const componentIds =
      ruleOptions?.map((option) => option.component_id) || [];
    console.log(`\n🧩 [Step 5/6] Fetching components...`);
    console.log(`   Parameters: { id: [${componentIds.join(", ")}] }`);

    const { data: components, error: componentsError } = await supabase
      .schema("public")
      .from("components")
      .select("*")
      .in("id", componentIds);

    if (componentsError) {
      console.error(`❌ [Step 5/6] Components fetch failed:`, componentsError);
      throw componentsError;
    }

    console.log(`✅ [Step 5/6] Components fetched successfully:`);
    console.log(`   Count: ${components?.length || 0}`);
    console.log(
      `   Components:`,
      components?.map((comp) => ({
        id: comp.id,
        name: comp.name,
        type: comp.component_type_id,
        price: comp.price_per_serving,
      })) || []
    );

    // 6. Transform and combine all data
    console.log(`\n🔧 [Step 6/6] Transforming and combining data...`);
    const transformedItems = transformToCompleteMenuItems(
      baseItems,
      items || [],
      rules || [],
      ruleOptions || [],
      components || []
    );

    const endTime = Date.now();
    const duration = endTime - startTime;

    console.log(`✅ [Step 6/6] Data transformation completed successfully:`);
    console.log(`   Final menu items count: ${transformedItems.length}`);
    console.log(`   Total processing time: ${duration}ms`);
    console.log(
      `\n🎉 [fetchCompleteMenuItems] completed successfully in ${duration}ms`
    );

    // Log summary of final result
    transformedItems.forEach((item, index) => {
      console.log(`   ${index + 1}. ${item.name} (ID: ${item.base_item_id})`);
      console.log(`      - Variants: ${item.variants.length}`);
      console.log(`      - Rules: ${item.rules.length}`);
      if (item.rules.length > 0) {
        item.rules.forEach((rule) => {
          console.log(
            `        • ${rule.group_name}: ${rule.options.length} options`
          );
        });
      }
    });

    return transformedItems;
  } catch (error: any) {
    const endTime = Date.now();
    const duration = endTime - startTime;

    console.error(`\n💥 [fetchCompleteMenuItems] FAILED after ${duration}ms`);
    console.error(`   Franchise ID: ${franchiseId}`);
    console.error(`   Error details:`, {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
      stack: error.stack,
    });

    throw new Error(`Failed to fetch staging menu: ${error.message}`);
  }
}

/**
 * Fetch available components for a franchise from staging schema
 */
export async function fetchComponents(
  franchiseId: number
): Promise<Component[]> {
  console.log(
    `\n🧩 [fetchComponents] Starting fetch for franchise ${franchiseId}`
  );
  const startTime = Date.now();

  try {
    console.log(`📋 Fetching components from staging.components...`);
    console.log(`   Parameters: { franchise_id: ${franchiseId} }`);

    const { data, error } = await supabase
      .schema("public")
      .from("components")
      .select("*")
      .eq("franchise_id", franchiseId);

    if (error) {
      console.error(`❌ Components fetch failed:`, error);
      throw error;
    }

    console.log(`✅ Components fetched successfully:`);
    console.log(`   Count: ${data?.length || 0}`);
    console.log(
      `   Raw components:`,
      data?.map((comp) => ({
        id: comp.id,
        name: comp.name,
        type: comp.component_type_id,
        price: comp.price_per_serving,
        weight: comp.serving_weight,
      })) || []
    );

    // Map staging data to Component interface
    const transformedComponents = (data || []).map((item: any) => ({
      component_id: item.id,
      servings_per_item: item.serving_weight || 1, // Use serving_weight as servings_per_item or default to 1
      is_base: false, // Default to false for non-base components
      price_per_serving: item.price_per_serving || 0,
    }));

    const endTime = Date.now();
    const duration = endTime - startTime;

    console.log(`🔧 Data transformation completed:`);
    console.log(
      `   Transformed components:`,
      (data || []).map((item, index) => ({
        component_id: transformedComponents[index]?.component_id,
        name: item.name, // Use original name from data
        price_per_serving: transformedComponents[index]?.price_per_serving,
      }))
    );

    console.log(`✅ [fetchComponents] completed successfully in ${duration}ms`);

    return transformedComponents;
  } catch (error: any) {
    const endTime = Date.now();
    const duration = endTime - startTime;

    console.error(`\n💥 [fetchComponents] FAILED after ${duration}ms`);
    console.error(`   Franchise ID: ${franchiseId}`);
    console.error(`   Error details:`, {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
      stack: error.stack,
    });

    throw new Error(`Failed to fetch components: ${error.message}`);
  }
}

/**
 * Test direct access to staging.categories for debugging
 */
export async function testCategoriesAccess(
  franchiseId: number
): Promise<any[]> {
  console.log(
    `\n🧪 [testCategoriesAccess] Testing direct access to staging.categories for franchise ${franchiseId}`
  );
  const startTime = Date.now();

  try {
    console.log(`📋 [Test] Direct query: staging.categories`);
    console.log(`   Parameters: { franchise_id: ${franchiseId} }`);

    const { data, error } = await supabase
      .schema("public")
      .from("categories")
      .select("*")
      .eq("franchise_id", franchiseId);

    if (error) {
      console.error(`❌ [Test] Categories test query failed:`, error);
      throw error;
    }

    const endTime = Date.now();
    const duration = endTime - startTime;

    console.log(`✅ [Test] Categories test query successful in ${duration}ms:`);
    console.log(`   Count: ${data?.length || 0}`);
    console.log(`   Data:`, data);

    // Also test without franchise filter to see if ANY categories exist
    console.log(
      `\n🔍 [Test] Checking all categories in staging.categories (no filter)...`
    );
    const { data: allData, error: allError } = await supabase
      .schema("public")
      .from("categories")
      .select("*");

    if (allError) {
      console.error(`❌ [Test] All categories query failed:`, allError);
    } else {
      console.log(
        `📊 [Test] Total categories in staging.categories: ${allData?.length || 0}`
      );
      if (allData && allData.length > 0) {
        console.log(`   Sample data:`, allData.slice(0, 5));
        const franchiseIds = [
          ...new Set(allData.map((cat) => cat.franchise_id)),
        ];
        console.log(`   Franchise IDs found: [${franchiseIds.join(", ")}]`);
      }
    }

    return data || [];
  } catch (error: any) {
    const endTime = Date.now();
    const duration = endTime - startTime;

    console.error(`\n💥 [testCategoriesAccess] FAILED after ${duration}ms`);
    console.error(`   Franchise ID: ${franchiseId}`);
    console.error(`   Error details:`, {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
      stack: error.stack,
    });

    throw error;
  }
}

/**
 * Check if an item has customization rules
 */
export function hasCustomizationRules(item: {
  name: string;
  rules?: any[];
}): boolean {
  const hasRules = Boolean(item.rules && item.rules.length > 0);
  console.log(
    `🔍 [hasCustomizationRules] Item "${item.name}" has customization rules: ${hasRules}`
  );
  return hasRules;
}

/**
 * Get customization rules for an item
 */
export function getCustomizationRules(item: {
  name: string;
  rules?: any[];
}): any[] {
  const rules = item.rules || [];
  console.log(
    `📐 [getCustomizationRules] Retrieved ${rules.length} customization rules for item "${item.name}"`
  );
  return rules;
}

/**
 * Transform raw staging data into complete menu items
 */
function transformToCompleteMenuItems(
  baseItems: StagingBaseItem[],
  items: StagingItem[],
  rules: StagingItemRule[],
  ruleOptions: StagingItemRuleOption[],
  components: any[]
): StagingMenuItemComplete[] {
  console.log(
    `🔧 [transformToCompleteMenuItems] Starting data transformation...`
  );
  console.log(
    `   Input counts: baseItems=${baseItems.length}, items=${items.length}, rules=${rules.length}, ruleOptions=${ruleOptions.length}, components=${components.length}`
  );

  return baseItems.map((baseItem, index) => {
    console.log(
      `\n   📦 [Transform] Processing base item ${index + 1}/${baseItems.length}: "${baseItem.name}" (ID: ${baseItem.base_item_id})`
    );

    // Get variants for this base item and convert prices from cents to dollars
    const variants = items
      .filter((item) => item.base_item_id === baseItem.base_item_id)
      .map((variant) => ({
        ...variant,
        price: variant.price / 100, // Convert from cents to dollars
      }));
    console.log(
      `      🔄 Found ${variants.length} variants:`,
      variants.map((v) => ({ id: v.item_id, name: v.name, price: v.price }))
    );

    // Get all item IDs for this base item
    const itemIds = variants.map((variant) => variant.item_id);
    console.log(`      📝 Item IDs: [${itemIds.join(", ")}]`);

    // Get rules for any of these items
    const itemRules = rules.filter(
      (rule) => rule.item_id && itemIds.includes(rule.item_id)
    );
    console.log(
      `      📐 Found ${itemRules.length} rules:`,
      itemRules.map((r) => ({
        id: r.rule_id,
        group: r.group_name,
        item_id: r.item_id,
      }))
    );

    // Transform rules with their options and components
    const transformedRules = itemRules.map((rule, ruleIndex) => {
      console.log(
        `         🔧 [Rule ${ruleIndex + 1}] Processing rule "${rule.group_name}" (ID: ${rule.rule_id})`
      );

      const ruleOptionsList = ruleOptions.filter(
        (option) => option.rule_id === rule.rule_id
      );
      console.log(
        `            ⚙️  Found ${ruleOptionsList.length} options for this rule`
      );

      const optionsWithComponents = ruleOptionsList
        .map((option, optionIndex) => {
          const component = components.find(
            (comp) => comp.id === option.component_id
          );
          console.log(
            `               🧩 [Option ${optionIndex + 1}] Component ${option.component_id}: ${component ? `"${component.name}"` : "NOT FOUND"}`
          );

          return {
            ...option,
            component: component
              ? {
                  component_id: component.id,
                  servings_per_item: component.serving_weight || 1,
                  is_base: false,
                  price_per_serving: component.price_per_serving || 0,
                }
              : null,
          };
        })
        .filter((option) => {
          const isValid = option.component !== null;
          if (!isValid) {
            console.warn(
              `               ⚠️  Filtered out option with missing component (ID: ${option.component_id})`
            );
          }
          return isValid;
        }) as Array<StagingItemRuleOption & { component: Component }>;

      console.log(
        `            ✅ Rule "${rule.group_name}" processed with ${optionsWithComponents.length} valid options`
      );

      return {
        ...rule,
        options: optionsWithComponents,
      };
    });

    console.log(
      `      ✅ Base item "${baseItem.name}" processed with ${variants.length} variants and ${transformedRules.length} rules`
    );

    return {
      ...baseItem,
      variants,
      rules: transformedRules,
    };
  });
}
