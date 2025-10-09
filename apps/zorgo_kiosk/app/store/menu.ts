import { create } from "zustand";
import { Category, MenuItem } from "@/app/config/interfaces";
import { devtools, persist } from "zustand/middleware";
import { supabase } from "@/app/lib/supabase";

interface MenuState {
    menu: MenuItem[];
    getMenu: () => MenuItem[];
    setMenuData: (menu: MenuItem[]) => void;

    location_id: number;
    franchise_id: number;

    categoryData: Category[];
    getCategoryData: () => Category[];
    setCategoryData: (categoryData: Category[]) => void;

    start: () => Promise<void>;
    remoteMenuLastUpdated: () => Promise<Date>;
    isLocalMenuFresh: () => Promise<boolean>;
    refreshLocalMenu: () => Promise<void>;
    menuChangeListener: () => void;

    lastUpdatedAt: Date;
    setLastUpdatedAt: (lastUpdatedAt: Date) => void;
}

const MenuStore = create<MenuState>()(
    (set, get) => ({
        menu: [],
        location_id: 2,
        franchise_id: 1,
        setMenuData: (menu: MenuItem[]) => { set({ menu }), console.log(menu) },
        getMenu: () => get().menu,

        categoryData: [],
        setCategoryData: (categoryData: Category[]) => set({ categoryData: categoryData }),
        getCategoryData: () => get().categoryData,

        lastUpdatedAt: new Date(0),
        getLastUpdatedAt: () => get().lastUpdatedAt,

        setLastUpdatedAt: (lastUpdatedAt: Date) => set({ lastUpdatedAt }),

        start: async () => {
            console.log("starting menu manager");
            get().remoteMenuLastUpdated();
            if (!(await get().isLocalMenuFresh())) {
                console.log("menu is fresh, no need to refresh");
            }
            else {
                get().refreshLocalMenu();
            }

            get().menuChangeListener();
        },

        remoteMenuLastUpdated: async () => {
            const { data, error } = await supabase
                .from('items')
                .select('updated_at')
                .order('updated_at', { ascending: false })
                .limit(1)
                .single();
            if (error) {
                console.log(error, "error getting menu last updated")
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
            const { data: menuItemData, error: menuItemError } = await supabase
                .from('items')
                .select('*, base_items(category_id, franchise_id)')
                .eq('base_items.franchise_id', get().franchise_id)
            const { data: categoryData, error: categoryError } = await supabase
                .from('categories')
                .select('*')
                .eq('franchise_id', get().franchise_id)
            if (menuItemError) {
                console.log(menuItemError, "error refreshing menu data");
                throw new Error("error refreshing menu data");
            }
            if (categoryError) {
                console.log(categoryError, "error refreshing category data");
                throw new Error("error refreshing category data");
            }

            // Fetch rules with components and items
            const { data: rulesData, error: rulesError } = await supabase
                .from('item_rules')
                .select(`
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
            const rules = rulesData?.map((rule: any) => ({
                rule_id: rule.rule_id,
                group_name: rule.group_name,
                min_selection: rule.min_selection,
                max_selection: rule.max_selection,
                included_quantity: rule.included_quantity,
                item_id: rule.item_id,
                category_id: rule.category_id,
                components: rule.rule_components?.map((rc: any) => ({
                    component_id: rc.component_id,
                    name: rc.components?.name || "",
                    upcharge_price: rc.upcharge_price || 0,
                })) || [],
                items: rule.rule_items?.map((ri: any) => ({
                    item_id: ri.item_id,
                    name: ri.items?.name || "",
                    upcharge_price: ri.upcharge_price || 0,
                })) || [],
            })) || [];

            // Associate rules with menu items
            const menuWithRules = menuItemData?.map((item: any) => {
                const itemRules = rules.filter(
                    (rule: any) =>
                        (rule.item_id && rule.item_id === item.item_id) ||
                        (rule.category_id && rule.category_id === item.base_items?.category_id)
                );
                return {
                    ...item,
                    category_id: item.base_items?.category_id,
                    rules: itemRules,
                    default_components: [],
                };
            }) || [];

            console.log("menuItemData", menuWithRules);
            set({ menu: menuWithRules as unknown as MenuItem[], categoryData: categoryData as unknown as Category[] });
            set({ lastUpdatedAt: new Date() });
        },

        menuChangeListener: async () => {
            const channel = supabase.channel('schema-db-changes')
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'items', filter: `franchise_id=eq.${get().franchise_id}` },
                    () => {
                        get().refreshLocalMenu();
                    }
                );
            channel.subscribe();
        },

    }),

);

export const useGetMenu = () => MenuStore((state) => state.menu);
export const setMenu = (menu: MenuItem[]) => MenuStore.getState().setMenuData(menu);

export const useGetLastUpdatedAt = () => MenuStore((state) => state.lastUpdatedAt);
export const setLastUpdatedAt = (lastUpdatedAt: Date) => MenuStore.getState().setLastUpdatedAt(lastUpdatedAt);

export const useGetCategoryData = () => MenuStore((state) => state.categoryData);
export const setCategoryData = (categoryData: Category[]) => MenuStore.getState().setCategoryData(categoryData);


export default MenuStore;