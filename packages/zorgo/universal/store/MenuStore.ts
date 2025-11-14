import { create } from "zustand";
import { Category, Component, Rule, BaseMenuItem } from "../interfaces";
import { supabase } from "../utils/supabase";

interface MenuState {
  getMenu: () => {
    items: BaseMenuItem[];
    categories: Category[];
    rules: Rule[];
    components: Component[];
  };

  setMenuData: (menu: {
    items: BaseMenuItem[];
    categories: Category[];
    rules: Rule[];
    components: Component[];
  }) => void;

  menu: {
    items: BaseMenuItem[];
    categories: Category[];
    rules: Rule[];
    components: Component[];
  };

  // should be moved to session store
  location_id: number;
  franchise_id: number;

  start: () => Promise<void>;

  remoteMenuLastUpdated: () => Promise<Date>;
  isLocalMenuFresh: () => Promise<boolean>;
  refreshLocalMenu: () => Promise<void>;
  menuChangeListener: () => void;

  lastUpdatedAt: Date;
  setLastUpdatedAt: (lastUpdatedAt: Date) => void;
}

const MenuStore = create<MenuState>()((set, get) => ({
  menu: {
    items: [],
    categories: [],
    rules: [],
    components: [],
  },

  location_id: 2,
  franchise_id: 1,

  setMenuData: (menu: {
    items: BaseMenuItem[];
    categories: Category[];
    rules: Rule[];
    components: Component[];
  }) => {
    set({ menu });
  },
  getMenu: () => get().menu,

  lastUpdatedAt: new Date(0),
  getLastUpdatedAt: () => get().lastUpdatedAt,

  setLastUpdatedAt: (lastUpdatedAt: Date) => set({ lastUpdatedAt }),

  start: async () => {
    console.log("starting menu manager");
    get().remoteMenuLastUpdated();
    if (!(await get().isLocalMenuFresh())) {
      console.log("menu is fresh, no need to refresh");
    } else {
      get().refreshLocalMenu();
    }

    get().menuChangeListener();
  },

  remoteMenuLastUpdated: async () => {
    const { data, error } = await supabase
      .from("items")
      .select("updated_at")
      .order("updated_at", { ascending: false })
      .limit(1)
      .single();
    if (error) {
      console.log(error, "error getting menu last updated");
      throw new Error("error getting menu last updated");
    }
    if (!data || !data.updated_at) {
      return new Date(0);
    }
    return new Date(data.updated_at as unknown as string);
  },

  isLocalMenuFresh: async () => {
    const remoteMenuLastTouched = await get().remoteMenuLastUpdated();
    const localMenuLastTouched = get().lastUpdatedAt;
    return remoteMenuLastTouched >= localMenuLastTouched;
  },

  refreshLocalMenu: async () => {
    // get menu item data
    let { data: menuItemData, error: menuItemError } = await supabase
      .from("items")
      .select("*, base_items(category_id, franchise_id)")
      .eq("base_items.franchise_id", get().franchise_id);

    if (menuItemError) {
      console.log(menuItemError, "error refreshing menu data");
      throw new Error("error refreshing menu data");
    } else if (!menuItemData) {
      console.log("no menu item data found");
      return;
    }

    // get base item data
    const { data: baseItemData, error: baseItemError } = await supabase
      .from("base_items")
      .select("*")
      .eq("franchise_id", get().franchise_id);

    if (baseItemError) {
      console.log(baseItemError, "error getting base item data");
      throw new Error("error getting base item data");
    } else if (!baseItemData) {
      console.log("no base item data found");
      return;
    }

    // get cateogry data
    const { data: categoryData, error: categoryError } = await supabase
      .from("categories")
      .select("*")
      .eq("franchise_id", get().franchise_id);

    if (categoryError) {
      console.log(categoryError, "error refreshing category data");
      throw new Error("error refreshing category data");
    }

    // get components
    const { data: componentData, error: componentError } = await supabase
      .from("item_components")
      .select("components(*), item_id, servings_per_item")
      .in(
        "item_id",
        menuItemData.map((item: any) => item.item_id)
      );

    if (componentError) {
      console.log(componentError, "error getting component data");
      throw new Error("error getting component data");
    } else if (!componentData) {
      console.log("no component data found");
      return;
    }

    // flattern component data
    const components = componentData.map((component: any) => ({
      servings_per_item: component.servings_per_item,
      is_base: component.components?.is_base,
      price_per_serving: component.components?.price_per_serving,
      component_type: component.components?.component_type,
      serving_weight: component.components?.serving_weight,
      component_id: component.components?.id,
      name: component.components?.name,
      upcharge_price: component.components?.upcharge_price,
      item_id: component.item_id,
    })) as Component[];

    // Fetch rules with components and items
    const { data: rulesData, error: rulesError } = await supabase.from(
      "item_rules"
    ).select(`
                    rule_id,
                    category_id,
                    item_id,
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
                            name
                        )
                    )
                `);

    if (rulesError) {
      console.error("Failed to fetch rules:", rulesError);
    }

    // Transform rules data to match Rule interface
    const rules =
      rulesData?.map((rule: any) => ({
        rule_id: rule.rule_id,
        group_name: rule.group_name,
        min_selection: rule.min_selection,
        max_selection: rule.max_selection,
        included_quantity: rule.included_quantity,
        item_id: rule.item_id,
        category_id: rule.category_id,
        components:
          rule.rule_components?.map((rc: any) => ({
            component_id: rc.component_id,
            name: rc.components?.name || "",
            upcharge_price: rc.upcharge_price || 0,
          })) || [],
        items:
          rule.rule_items?.map((ri: any) => ({
            item_id: ri.item_id,
            name: ri.items?.name || "",
            upcharge_price: ri.upcharge_price || 0,
          })) || [],
      })) || [];

    // link rules and components to menu items and flatten category_id and franchise_id
    menuItemData = menuItemData.map((item) => ({
      ...item,
      rules: rules.filter((rule: Rule) => rule.item_id === item.item_id),
      components: components.filter(
        (component: Component) => component.item_id === item.item_id
      ),
      category_id: item.base_items?.category_id, // flatten category_id and franchise_id
      franchise_id: item.base_items?.franchise_id,
    }));
    const baseWithVariants = baseItemData.map((base: BaseMenuItem) => ({
      ...base,
      items: menuItemData.filter(
        (item: any) => item.base_item_id === base.base_item_id
      ),
    })) as BaseMenuItem[];
    set({
      menu: {
        items: baseWithVariants as BaseMenuItem[],
        categories: categoryData as Category[],
        rules: rules as Rule[],
        components: components as Component[],
      },
    });

    set({ lastUpdatedAt: new Date() });
  },

  menuChangeListener: async () => {
    const channel = supabase.channel("schema-db-changes").on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "items",
        filter: `franchise_id=eq.${get().franchise_id}`,
      },
      () => {
        get().refreshLocalMenu();
      }
    );
    channel.subscribe();
  },
}));

export const useGetMenuData = () => MenuStore((state) => state.menu);
export const setMenu = (menu: {
  items: BaseMenuItem[];
  categories: Category[];
  rules: Rule[];
  components: Component[];
}) => MenuStore.getState().setMenuData(menu);

export const useGetLastUpdatedAt = () =>
  MenuStore((state) => state.lastUpdatedAt);
export const setLastUpdatedAt = (lastUpdatedAt: Date) =>
  MenuStore.getState().setLastUpdatedAt(lastUpdatedAt);

export default MenuStore;
