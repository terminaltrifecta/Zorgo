import { supabase } from "../supabase/supabase";
import { ComponentData } from "../interfaces";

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
  rules: Array<StagingItemRule & {
    options: Array<StagingItemRuleOption & {
      component: ComponentData;
    }>;
  }>;
}

/**
 * Centralized service for all staging menu operations
 * This keeps staging-specific logic in one place for reusability across projects
 */
export class StagingMenuService {
  private franchiseId: number;

  constructor(franchiseId: number) {
    this.franchiseId = franchiseId;
  }

  /**
   * Fetch all base items with their rules and component options
   */
  async fetchCompleteMenuItems(): Promise<StagingMenuItemComplete[]> {
    try {
      // 1. Fetch base items
      const { data: baseItems, error: baseItemsError } = await supabase
        .schema("staging")
        .from("base_items")
        .select("*")
        .eq("franchise_id", this.franchiseId);

      if (baseItemsError) throw baseItemsError;
      if (!baseItems || baseItems.length === 0) return [];

      const baseItemIds = baseItems.map(item => item.base_item_id);

      // 2. Fetch item variants for each base item
      const { data: items, error: itemsError } = await supabase
        .schema("staging")
        .from("items")
        .select("*")
        .in("base_item_id", baseItemIds);

      if (itemsError) throw itemsError;

      // 3. Fetch item rules for each item
      const itemIds = items?.map(item => item.item_id) || [];
      const { data: rules, error: rulesError } = await supabase
        .schema("staging")
        .from("item_rules")
        .select("*")
        .in("item_id", itemIds);

      if (rulesError) throw rulesError;

      // 4. Fetch rule options for each rule
      const ruleIds = rules?.map(rule => rule.rule_id) || [];
      const { data: ruleOptions, error: ruleOptionsError } = await supabase
        .schema("staging")
        .from("item_rule_options")
        .select("*")
        .in("rule_id", ruleIds);

      if (ruleOptionsError) throw ruleOptionsError;

      // 5. Fetch component data for the options
      const componentIds = ruleOptions?.map(option => option.component_id) || [];
      const { data: components, error: componentsError } = await supabase
        .schema("staging")
        .from("components")
        .select("*")
        .in("id", componentIds);

      if (componentsError) throw componentsError;

      // 6. Transform and combine all data
      return this.transformToCompleteMenuItems(
        baseItems,
        items || [],
        rules || [],
        ruleOptions || [],
        components || []
      );
    } catch (error: any) {
      console.error("Error fetching staging menu items:", error);
      throw new Error(`Failed to fetch staging menu: ${error.message}`);
    }
  }

  /**
   * Fetch available components for a franchise
   */
  async fetchComponents(): Promise<ComponentData[]> {
    try {
      const { data, error } = await supabase
        .schema("staging")
        .from("components")
        .select("*")
        .eq("franchise_id", this.franchiseId);

      if (error) throw error;

      // Map staging data to ComponentData interface
      return (data || []).map((item: any) => ({
        component_id: item.id,
        name: item.name,
        component_type_id: item.component_type_id,
        serving_weight: item.serving_weight,
        in_container: item.in_container,
        price_per_serving: item.price_per_serving || 0,
        franchise_id: item.franchise_id,
      }));
    } catch (error: any) {
      console.error("Error fetching components:", error);
      throw new Error(`Failed to fetch components: ${error.message}`);
    }
  }

  /**
   * Transform raw staging data into complete menu items
   */
  private transformToCompleteMenuItems(
    baseItems: StagingBaseItem[],
    items: StagingItem[],
    rules: StagingItemRule[],
    ruleOptions: StagingItemRuleOption[],
    components: any[]
  ): StagingMenuItemComplete[] {
    return baseItems.map(baseItem => {
      // Get variants for this base item
      const variants = items.filter(item => item.base_item_id === baseItem.base_item_id);
      
      // Get all item IDs for this base item
      const itemIds = variants.map(variant => variant.item_id);
      
      // Get rules for any of these items
      const itemRules = rules.filter(rule => 
        rule.item_id && itemIds.includes(rule.item_id)
      );

      // Transform rules with their options and components
      const transformedRules = itemRules.map(rule => {
        const ruleOptionsList = ruleOptions.filter(option => option.rule_id === rule.rule_id);
        
        const optionsWithComponents = ruleOptionsList.map(option => {
          const component = components.find(comp => comp.id === option.component_id);
          return {
            ...option,
            component: component ? {
              component_id: component.id,
              name: component.name,
              component_type_id: component.component_type_id,
              serving_weight: component.serving_weight,
              in_container: component.in_container,
              price_per_serving: component.price_per_serving || 0,
              franchise_id: component.franchise_id,
            } : null,
          };
        }).filter(option => option.component !== null) as Array<StagingItemRuleOption & { component: ComponentData }>;

        return {
          ...rule,
          options: optionsWithComponents,
        };
      });

      return {
        ...baseItem,
        variants,
        rules: transformedRules,
      };
    });
  }

  /**
   * Convert staging menu item to legacy MenuItemData format for backward compatibility
   */
  static toLegacyMenuItemData(stagingItem: StagingMenuItemComplete): any {
    // Use the first variant as the primary item
    const primaryVariant = stagingItem.variants[0];
    
    return {
      item_id: primaryVariant?.item_id || stagingItem.base_item_id,
      franchise_id: stagingItem.franchise_id,
      name: stagingItem.name,
      price: primaryVariant?.price || 0,
      item_status_id: stagingItem.status_id,
      category_id: stagingItem.category_id,
      image: primaryVariant?.image || [],
      // Add staging-specific data
      _stagingData: stagingItem,
      _isStaging: true,
    };
  }

  /**
   * Check if an item has customization rules
   */
  static hasCustomizationRules(item: any): boolean {
    return item._isStaging && item._stagingData?.rules?.length > 0;
  }

  /**
   * Get customization rules for an item
   */
  static getCustomizationRules(item: any): StagingItemRule[] {
    if (!item._isStaging || !item._stagingData) return [];
    return item._stagingData.rules || [];
  }
}

// Default instance using franchise ID 1 (kept for backward compatibility)
export const defaultStagingMenuService = new StagingMenuService(1);

// Helper function to create instances for specific franchises
export const createStagingMenuService = (franchiseId: number): StagingMenuService => {
  return new StagingMenuService(franchiseId);
};