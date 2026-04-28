// zorgo/universal/store/MenuStore.ts

import { create } from "zustand";
import {
  Category,
  Component,
  ItemVariant,
  MenuStoreStartOptions,
  MenuVisibilityMode,
  MenuItem,
  Rule,
  VisibilityConditionGroupAssignment,
  VisibilityEffect,
  VisibilityPlatform,
} from "../interfaces";
import {
  buildVisibilityEvaluationContext,
  evaluateVisibilityCondition,
} from "../utils";
import { supabase } from "../utils/supabase";
import { createJSONStorage, devtools, persist } from "zustand/middleware";
import { AuthStore } from "./AuthStore";
import LogStore from "./LogStore";
import useLocationStore from "./LocationStore";
import { trackPosTelemetry } from "../utils/trackPosTelemetry";

let __zorgoMenuChannel: any | null = null;
let __zorgoMenuRetryTimeout: any | null = null;
let __zorgoBaseItemChannel: any | null = null;
let __zorgoBaseItemRetryTimeout: any | null = null;
const PRODUCT_IMAGES_BUCKET = "product-images";

type VisibilityTargetEffect = VisibilityEffect | undefined;

type BaseItemVisibilityRow = {
  base_item_id: number;
  category_id: number | null;
};

type ItemVisibilityRow = {
  item_id: number;
  base_item_id: number | null;
};

type CategoryVisibilityRow = {
  category_id: number;
};

type MenuVisibilityPlan = {
  categoryIds: number[];
  baseItemIds: number[];
  itemIds: number[];
};

type RuntimeVisibilityContext = {
  mode: MenuVisibilityMode;
  platform?: VisibilityPlatform;
};

function parseMenuStartInput(
  input?: number | MenuStoreStartOptions,
): MenuStoreStartOptions {
  if (typeof input === "number") {
    return { franchiseId: input };
  }

  return input ?? {};
}

function resolveTargetEffect(
  effects: VisibilityEffect[],
): VisibilityTargetEffect {
  if (effects.includes("exclude")) {
    return "exclude";
  }
  if (effects.includes("include")) {
    return "include";
  }
  return undefined;
}

function buildEffectMap(
  assignments: VisibilityConditionGroupAssignment[],
  selector: (
    assignment: VisibilityConditionGroupAssignment,
  ) => number | null | undefined,
): Map<number, VisibilityTargetEffect> {
  const bucket = new Map<number, VisibilityEffect[]>();

  for (const assignment of assignments) {
    const targetId = selector(assignment);
    if (targetId == null) continue;
    const effects = bucket.get(targetId) ?? [];
    effects.push(assignment.effect);
    bucket.set(targetId, effects);
  }

  return new Map(
    Array.from(bucket.entries()).map(([targetId, effects]) => [
      targetId,
      resolveTargetEffect(effects),
    ]),
  );
}

function buildMenuVisibilityPlan(params: {
  assignments: VisibilityConditionGroupAssignment[];
  categoryRows: CategoryVisibilityRow[];
  baseItemRows: BaseItemVisibilityRow[];
  itemRows: ItemVisibilityRow[];
}): MenuVisibilityPlan {
  const { assignments, categoryRows, baseItemRows, itemRows } = params;

  const categoryEffects = buildEffectMap(
    assignments,
    (assignment) => assignment.category_id,
  );
  const baseItemEffects = buildEffectMap(
    assignments,
    (assignment) => assignment.base_item_id,
  );
  const itemEffects = buildEffectMap(
    assignments,
    (assignment) => assignment.item_id,
  );

  const baseItemById = new Map(
    baseItemRows.map((row) => [row.base_item_id, row] as const),
  );
  const itemById = new Map(itemRows.map((row) => [row.item_id, row] as const));

  const isCategoryIncluded = (categoryId: number): boolean =>
    categoryEffects.get(categoryId) !== "exclude";

  const isBaseItemIncludedByDecision = (baseItemId: number): boolean => {
    const directEffect = baseItemEffects.get(baseItemId);
    if (directEffect === "include") return true;
    if (directEffect === "exclude") return false;

    const baseItem = baseItemById.get(baseItemId);
    if (!baseItem?.category_id) return true;
    return isCategoryIncluded(baseItem.category_id);
  };

  const isItemIncludedByDecision = (itemId: number): boolean => {
    const directEffect = itemEffects.get(itemId);
    if (directEffect === "include") return true;
    if (directEffect === "exclude") return false;

    const item = itemById.get(itemId);
    if (!item?.base_item_id) return true;
    return isBaseItemIncludedByDecision(item.base_item_id);
  };

  const finalItemIds = itemRows
    .filter((row) => isItemIncludedByDecision(row.item_id))
    .map((row) => row.item_id);

  const finalBaseItemIds = new Set(
    baseItemRows
      .filter((row) => isBaseItemIncludedByDecision(row.base_item_id))
      .map((row) => row.base_item_id),
  );

  for (const itemId of finalItemIds) {
    const baseItemId = itemById.get(itemId)?.base_item_id;
    if (baseItemId != null) {
      finalBaseItemIds.add(baseItemId);
    }
  }

  const finalCategoryIds = new Set(
    categoryRows
      .filter((row) => isCategoryIncluded(row.category_id))
      .map((row) => row.category_id),
  );

  finalBaseItemIds.forEach((baseItemId) => {
    const categoryId = baseItemById.get(baseItemId)?.category_id;
    if (categoryId != null) {
      finalCategoryIds.add(categoryId);
    }
  });

  return {
    categoryIds: Array.from(finalCategoryIds),
    baseItemIds: Array.from(finalBaseItemIds),
    itemIds: finalItemIds,
  };
}

export interface MenuState {
  logLevel: number;

  lastUpdatedAt: Date;
  franchiseId?: number;
  visibilityPlatform?: VisibilityPlatform;
  visibilityMode: MenuVisibilityMode;
  remoteMenuLastUpdated: () => Promise<Date>;

  // functions
  start: (input?: number | MenuStoreStartOptions) => Promise<void>;
  setFranchiseId: (franchiseId: number) => void;

  // keep in mind all of the "add" functions are only adding to the locl state
  items: MenuItem[];
  setItems: (menu: MenuItem[]) => void;
  addItem: (item: MenuItem) => void;
  updateItem: (item: MenuItem) => void;
  deleteItem: (itemId: number) => void;

  // we shouldnt keep a list of variants since they're children to menuitems
  addVariant: (variant: ItemVariant, baseId: number) => void;
  updateVariant: (variant: ItemVariant, baseId: number) => void;
  deleteVariant: (variantId: number, baseId: number) => void;

  categories: Category[];
  setCategories: (categoryData: Category[]) => void;
  addCategory: (category: Category) => void;
  updateCategory: (category: Category) => void;
  deleteCategory: (categoryId: number) => void;

  rules: Rule[];
  setRules: (rules: Rule[]) => void;
  addRule: (rule: Rule) => void;
  updateRule: (rule: Rule) => void;
  deleteRule: (ruleId: number) => void;

  components: Component[];
  setComponents: (components: Component[]) => void;
  addComponent: (component: Component) => void;
  updateComponent: (component: Component) => void;
  deleteComponent: (componentId: number) => void;

  // helpers
  isLocalMenuFresh: () => Promise<boolean>;
  refreshLocalMenu: () => Promise<void>;
  menuChangeListener: () => void;
  cleanup: () => void;
  getItemImageUrl: (imagePath?: string | null) => string | null;

  setLastUpdatedAt: (lastUpdatedAt: Date) => void;

  // onboarding
  uploadMenuImage: (file: File, franchiseId: number) => Promise<string>;
}

const MenuStore = create<MenuState>()(
  persist(
    devtools(
      (set, get) => ({
        logLevel: 3, // 1 for information, 2 for warnings, 3 for errors

        location_id: undefined, // hardcoded right now
        franchiseId: undefined,
        visibilityPlatform: undefined,
        visibilityMode: "editor",
        lastUpdatedAt: new Date(0),

        setFranchiseId: (franchiseId: number) => set({ franchiseId }),

        remoteMenuLastUpdated: async () => {
          const { data, error } = await supabase
            .from("items")
            .select("updated_at")
            .order("updated_at", { ascending: false })
            .limit(1)
            .single();
          if (error) {
            if (get().logLevel <= 2) {
              console.warn(error, "error getting menu last updated");
            }
            throw new Error("error getting menu last updated");
          }
          if (!data || !data.updated_at) {
            return new Date(0);
          }
          return new Date(data.updated_at as unknown as string);
        },

        start: async (input) => {
          const options = parseMenuStartInput(input);
          const franchiseId =
            options.franchiseId ??
            get().franchiseId ??
            useLocationStore.getState().franchiseId;
          const visibilityPlatform =
            options.platform ?? get().visibilityPlatform;
          const visibilityMode =
            options.visibilityMode ??
            (visibilityPlatform ? "runtime" : "editor");

          if (get().logLevel <= 1) {
            console.debug("starting menu manager");
          }

          if (!franchiseId) {
            if (get().logLevel <= 3) {
              console.warn(
                "franchise id is not set, cannot start menu manager",
              );
            }
            return;
          }

          set({
            franchiseId,
            visibilityPlatform,
            visibilityMode,
          });

          // get menu
          get().refreshLocalMenu();

          // starts the menu change listener
          get().menuChangeListener();
        },

        items: [],

        setItems: (menu: MenuItem[]) => {
          set({ items: menu });
        },

        addItem: (item: MenuItem) => {
          set({ items: [...get().items, item] });
        },

        updateItem: (item: MenuItem) => {
          set({
            items: get().items.map((i) =>
              i.base_item_id === item.base_item_id ? item : i,
            ),
          });
        },

        deleteItem: (itemId: number) => {
          set({ items: get().items.filter((i) => i.base_item_id !== itemId) });
        },

        // adds variant as child to stored base item
        addVariant: (variant: ItemVariant, baseId: number) => {
          set({
            items: get().items.map((i) =>
              i.base_item_id === baseId
                ? { ...i, variants: [...i.variants, variant] }
                : i,
            ),
          });
        },

        updateVariant: (variant: ItemVariant, baseId: number) => {
          set({
            items: get().items.map((i) =>
              i.base_item_id === baseId
                ? {
                    ...i,
                    variants: i.variants.map((v) =>
                      v.item_id === variant.item_id ? variant : v,
                    ),
                  }
                : i,
            ),
          });
        },

        // delete variant from based item where it lives
        deleteVariant: (variantId: number, baseId: number) => {
          set({
            items: get().items.map((i) =>
              i.base_item_id === baseId
                ? {
                    ...i,
                    variants: i.variants.filter((v) => v.item_id !== variantId),
                  }
                : i,
            ),
          });
        },

        categories: [],

        setCategories: (categoryData: Category[]) =>
          set({ categories: categoryData }),

        addCategory: (category: Category) => {
          set({ categories: [...get().categories, category] });
        },

        updateCategory: (category: Category) => {
          set({
            categories: get().categories.map((c) =>
              c.category_id === category.category_id ? category : c,
            ),
          });
        },

        deleteCategory: (categoryId: number) => {
          set({
            categories: get().categories.filter(
              (c) => c.category_id !== categoryId,
            ),
          });
        },

        rules: [],

        setRules: (rules: Rule[]) => {
          set({ rules });
        },

        addRule: (rule: Rule) => {
          set({ rules: [...get().rules, rule] });
        },

        updateRule: (rule: Rule) => {
          set({
            rules: get().rules.map((r) =>
              r.rule_id === rule.rule_id ? rule : r,
            ),
          });
        },

        deleteRule: (ruleId: number) => {
          set({ rules: get().rules.filter((r) => r.rule_id !== ruleId) });
        },

        components: [],

        setComponents: (components: Component[]) => {
          set({ components });
        },

        addComponent: (component: Component) => {
          set({ components: [...get().components, component] });
        },

        updateComponent: (component: Component) => {
          set({
            components: get().components.map((c) =>
              c.id === component.id ? component : c,
            ),
          });
        },

        deleteComponent: (componentId: number) => {
          set({
            components: get().components.filter((c) => c.id !== componentId),
          });
        },

        isLocalMenuFresh: async () => {
          const remoteMenuLastTouched = await get().remoteMenuLastUpdated();
          const localMenuLastTouched = get().lastUpdatedAt;
          return remoteMenuLastTouched >= localMenuLastTouched;
        },

        refreshLocalMenu: async () => {
          const franchiseId = get().franchiseId;
          if (!franchiseId) {
            if (get().logLevel <= 2) {
              console.warn("franchise id is not set, cannot refresh menu");
            }
            return;
          }

          const runtimeContext: RuntimeVisibilityContext = {
            mode: get().visibilityMode,
            platform: get().visibilityPlatform,
          };

          const {
            data: categoryVisibilityRows,
            error: categoryVisibilityError,
          } = await supabase
            .from("categories")
            .select("category_id")
            .eq("franchise_id", franchiseId);

          if (categoryVisibilityError || !categoryVisibilityRows) {
            if (get().logLevel <= 2) {
              console.warn(
                categoryVisibilityError,
                "error getting category visibility data",
              );
            }
            throw new Error("error getting category visibility data");
          }

          const {
            data: baseItemVisibilityRows,
            error: baseItemVisibilityError,
          } = await supabase
            .from("base_items")
            .select("base_item_id, category_id")
            .eq("franchise_id", franchiseId);

          if (baseItemVisibilityError || !baseItemVisibilityRows) {
            if (get().logLevel <= 2) {
              console.warn(
                baseItemVisibilityError,
                "error getting base item visibility data",
              );
            }
            throw new Error("error getting base item visibility data");
          }

          const visibilityBaseItemIds = baseItemVisibilityRows.map(
            (baseItem: any) => baseItem.base_item_id,
          );

          const { data: itemVisibilityRows, error: itemVisibilityError } =
            visibilityBaseItemIds.length > 0
              ? await supabase
                  .from("items")
                  .select("item_id, base_item_id")
                  .in("base_item_id", visibilityBaseItemIds)
              : { data: [], error: null };

          if (itemVisibilityError || !itemVisibilityRows) {
            if (get().logLevel <= 2) {
              console.warn(
                itemVisibilityError,
                "error getting item visibility data",
              );
            }
            throw new Error("error getting item visibility data");
          }

          let visibilityPlan: MenuVisibilityPlan = {
            categoryIds: categoryVisibilityRows.map(
              (row: any) => row.category_id,
            ),
            baseItemIds: visibilityBaseItemIds,
            itemIds: itemVisibilityRows.map((row: any) => row.item_id),
          };

          if (
            runtimeContext.mode !== "editor" &&
            runtimeContext.platform != null
          ) {
            const visibilityContext = buildVisibilityEvaluationContext({
              platform: runtimeContext.platform,
            });
            const { data: rawAssignments, error: visibilityAssignmentsError } =
              await supabase
                .from("visibility_condition_group_assignments")
                .select(
                  `
									*,
									visibility_condition_groups (*)
								`,
                )
                .eq("visibility_condition_groups.franchise_id", franchiseId)
                .eq(
                  "visibility_condition_groups.platform",
                  runtimeContext.platform,
                );

            if (visibilityAssignmentsError) {
              if (get().logLevel <= 2) {
                console.warn(
                  visibilityAssignmentsError,
                  "visibility assignments unavailable, using unfiltered menu",
                );
              }
            } else {
              const activeAssignments =
                (
                  rawAssignments as
                    | VisibilityConditionGroupAssignment[]
                    | null
                    | undefined
                )?.filter((assignment) => {
                  const group = assignment.visibility_condition_groups;
                  return (
                    group?.condition != null &&
                    group.platform === visibilityContext.platform &&
                    evaluateVisibilityCondition(
                      group.condition,
                      visibilityContext,
                    )
                  );
                }) ?? [];

              visibilityPlan = buildMenuVisibilityPlan({
                assignments: activeAssignments,
                categoryRows: categoryVisibilityRows as CategoryVisibilityRow[],
                baseItemRows: baseItemVisibilityRows as BaseItemVisibilityRow[],
                itemRows: itemVisibilityRows as ItemVisibilityRow[],
              });
            }
          }

          const categoryIds = visibilityPlan.categoryIds;
          const baseItemIds = visibilityPlan.baseItemIds;
          const itemIds = visibilityPlan.itemIds;

          if (get().logLevel <= 1) {
            console.log("[MenuStore] visible targets:", {
              categories: categoryIds.length,
              baseItems: baseItemIds.length,
              items: itemIds.length,
              mode: runtimeContext.mode,
              platform: runtimeContext.platform,
            });
          }

          if (categoryIds.length === 0 || baseItemIds.length === 0) {
            set(
              {
                items: [],
                categories: [],
                rules: [],
                components: [],
              },
              false,
              "refreshLocalMenu",
            );
            set({ lastUpdatedAt: new Date() });
            return;
          }

          const { data: baseItemData, error: baseItemError } = await supabase
            .from("base_items")
            .select("*")
            .in("base_item_id", baseItemIds);
          if (get().logLevel <= 1) {
            console.log(
              "[MenuStore] base items:",
              baseItemData?.length ?? 0,
              "franchise_id:",
              franchiseId,
            );
          }

          if (baseItemError) {
            if (get().logLevel <= 2) {
              console.warn(baseItemError, "error getting base item data");
            }
            LogStore.getState().error("[Menu] Failed to fetch base items");
            LogStore.getState().reportError(
              new Error("error getting base item data"),
              true,
            );
            throw new Error("error getting base item data");
          }

          if (get().logLevel <= 1) {
            console.info("[MENU STORE] base item ids: ", baseItemIds);
          }
          if (get().logLevel <= 1) {
            console.log("[MenuStore] base_item ids:", baseItemIds.length);
          }

          let menuItemData: any[] | null = [];
          let menuItemError: any = null;
          if (itemIds.length > 0) {
            const itemResponse = await supabase
              .from("items")
              .select("*, base_items(category_id, franchise_id)")
              .in("item_id", itemIds);
            menuItemData = itemResponse.data;
            menuItemError = itemResponse.error;
          }

          if (menuItemError || !menuItemData) {
            if (get().logLevel <= 2) {
              console.warn(menuItemError, "error getting menu item data");
            }
            LogStore.getState().error("[Menu] Failed to fetch menu items");
            LogStore.getState().reportError(
              new Error("error getting menu item data"),
              true,
            );
            throw new Error("error getting menu item data");
          }

          // get cateogry data
          const { data: categoryData, error: categoryError } = await supabase
            .from("categories")
            .select("*")
            .in("category_id", categoryIds);

          if (categoryError) {
            if (get().logLevel <= 2) {
              console.warn(categoryError, "error refreshing category data");
            }
            throw new Error("error refreshing category data");
          }

          // get components
          const menuItemIds = menuItemData.map((item: any) => item.item_id);
          const { data: componentData, error: componentError } =
            menuItemIds.length > 0
              ? await supabase
                  .from("item_components")
                  .select("components(*), item_id, servings_per_item")
                  .in("item_id", menuItemIds)
              : { data: [], error: null };

          if (componentError) {
            if (get().logLevel <= 2) {
              console.warn(componentError, "error getting component data");
            }
            throw new Error("error getting component data");
          } else if (!componentData) {
            if (get().logLevel <= 2) {
              console.warn("no component data found");
            }
            return;
          }

          // flatten component data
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

          // fetch rules with components and items
          const fetchedItemIds = menuItemData.map((i: any) => i.item_id);
          const fetchedCategoryIds = categoryData.map(
            (c: any) => c.category_id,
          );

          const orFilter = [
            `item_id.in.(${fetchedItemIds.length > 0 ? fetchedItemIds.join(",") : -1})`,
            `base_item_id.in.(${baseItemIds.length > 0 ? baseItemIds.join(",") : -1})`,
            `category_id.in.(${fetchedCategoryIds.length > 0 ? fetchedCategoryIds.join(",") : -1})`,
          ].join(",");

          const { data: rulesData, error: rulesError } = await supabase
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
            if (get().logLevel <= 3) {
              console.error("Failed to fetch rules:", rulesError);
            }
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
              base_item_id: rule.base_item_id,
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

          set({ rules: rules }, false, "setRules");

          // link rules and components to menu items and flatten category_id and franchise_id
          menuItemData = menuItemData.map((item) => ({
            ...item,
            rules: rules.filter((rule: Rule) => rule.item_id === item.item_id),
            components: components.filter(
              (component: Component) => component.item_id === item.item_id,
            ),
            category_id: item.base_items?.category_id, // flatten category_id and franchise_id
            franchise_id: item.base_items?.franchise_id,
          }));

          // sift the menu items + rules into their respective base items as per the BaseItem interface
          const menu: MenuItem[] = baseItemData.map((baseItem: any) => ({
            ...baseItem,
            variants: menuItemData.filter(
              (item: any) => item.base_item_id === baseItem.base_item_id,
            ),
            rules: rules.filter(
              (rule: Rule) => rule.base_item_id === baseItem.base_item_id,
            ),
          }));

          // put the rules into the respective categories
          const categories = categoryData.map((category: any) => ({
            ...category,
            rules: rules.filter(
              (rule: Rule) => rule.category_id === category.category_id,
            ),
          }));

          // set the menu data
          set(
            {
              items: menu as MenuItem[],
              categories: categories as unknown as Category[],
              components: components as unknown as Component[],
            },
            false,
            "refreshLocalMenu",
          );

          LogStore.getState().info(
            "[Menu] Refreshed: " +
              menu.length +
              " items, " +
              categories.length +
              " categories",
          );
          set({ lastUpdatedAt: new Date() });
        },

        menuChangeListener: async () => {
          const franchiseId = get().franchiseId;
          if (!franchiseId) {
            if (get().logLevel <= 2) {
              console.warn(
                "[MenuStore] Cannot subscribe to menu changes without franchiseId",
              );
            }
            trackPosTelemetry("menu", "realtime_skipped", "no_franchise_id");
            return;
          }
          // Ensure we don't accumulate realtime channels / retry timers over long runtimes
          if (__zorgoMenuRetryTimeout) {
            clearTimeout(__zorgoMenuRetryTimeout);
            __zorgoMenuRetryTimeout = null;
          }
          if (__zorgoMenuChannel) {
            try {
              __zorgoMenuChannel.unsubscribe?.();
            } catch {}
            try {
              (supabase as any).removeChannel?.(__zorgoMenuChannel);
            } catch {}
            __zorgoMenuChannel = null;
          }

          const channel = supabase.channel(`menu-changes-${franchiseId}`).on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "items",
              filter: `franchise_id=eq.${franchiseId}`,
            },
            () => {
              get().refreshLocalMenu();
            },
          );
          __zorgoMenuChannel = channel;
          channel.subscribe((status) => {
            if (status === "SUBSCRIBED") {
              if (get().logLevel <= 1)
                console.log(`[MenuStore] Subscribed to menu changes`);
              LogStore.getState().info("[Menu] Listener subscribed");
              trackPosTelemetry("realtime", "menu_subscribed", undefined, {
                franchise_id: franchiseId,
              });
              return;
            }

            // CLOSED is expected when we intentionally unsubscribe (e.g., refresh/restart)
            if (status === "CLOSED") {
              if (get().logLevel <= 1) {
                console.log(`[MenuStore] Subscription status: ${status}`);
              }
              return;
            }

            // Only retry for actual error states
            if (status !== "CHANNEL_ERROR" && status !== "TIMED_OUT") {
              if (get().logLevel <= 2) {
                console.warn(`[MenuStore] Subscription status: ${status}`);
              }
              trackPosTelemetry("realtime", "menu_channel_status", status, {
                franchise_id: franchiseId,
              });
              return;
            }

            console.warn(
              `[MenuStore] Subscription status: ${status}. Reconnecting in 5s...`,
            );
            LogStore.getState().warn(
              "[Menu] Listener status: " + status + ", reconnecting",
            );
            trackPosTelemetry("realtime", "menu_channel_reconnecting", status, {
              franchise_id: franchiseId,
            });
            // Always cleanup the old channel before retrying
            try {
              __zorgoMenuChannel?.unsubscribe?.();
            } catch {}
            try {
              (supabase as any).removeChannel?.(__zorgoMenuChannel);
            } catch {}
            __zorgoMenuChannel = null;

            if (__zorgoMenuRetryTimeout) {
              clearTimeout(__zorgoMenuRetryTimeout);
            }
            __zorgoMenuRetryTimeout = setTimeout(() => {
              get().menuChangeListener();
            }, 5000);
          });
        },

        cleanup: () => {
          if (__zorgoMenuRetryTimeout) {
            clearTimeout(__zorgoMenuRetryTimeout);
            __zorgoMenuRetryTimeout = null;
          }
          if (__zorgoMenuChannel) {
            try {
              __zorgoMenuChannel.unsubscribe?.();
            } catch {}
            try {
              (supabase as any).removeChannel?.(__zorgoMenuChannel);
            } catch {}
            __zorgoMenuChannel = null;
          }
        },

        getItemImageUrl: (imagePath?: string | null) => {
          if (!imagePath) return null;
          const { data } = supabase.storage
            .from(PRODUCT_IMAGES_BUCKET)
            .getPublicUrl(imagePath);
          return data?.publicUrl ?? null;
        },

        setLastUpdatedAt: (lastUpdatedAt: Date) => set({ lastUpdatedAt }),

        uploadMenuImage: async (file: File): Promise<string> => {
          const franchiseId = useLocationStore.getState().franchiseId;

          if (!franchiseId) {
            if (get().logLevel <= 2) {
              console.warn(
                "[MenuStore] Cannot upload menu image without franchiseId",
              );
            }
            throw new Error("franchise id is not set");
          }

          const path = `franchise_id_${franchiseId}/menu-${Date.now()}`;
          const { error } = await supabase.storage
            .from("menu-images")
            .upload(path, file);
          if (error) throw error;
          return path;
        },
      }),
      { name: "MenuStore" },
    ),
    {
      name: "menu",
      onRehydrateStorage: () => (state, error) => {
        if (error || !state) return;
        const items = (state as any).items;
        if (items) {
          MenuStore.setState({ items: items });
        } else {
          MenuStore.setState({ items: [] });
        }
      },
      storage: createJSONStorage(() => {
        const global = globalThis as any;
        return typeof global.window?.localStorage !== "undefined"
          ? global.window.localStorage
          : require("@react-native-async-storage/async-storage").default;
      }),
    },
  ),
);

// -----------------------------------------------------------------
// Selectors / hooks
// -----------------------------------------------------------------
export const useGetMenu = () => MenuStore((state) => state.items);
export const useGetCategoryData = () => MenuStore((state) => state.categories);

export default MenuStore;
