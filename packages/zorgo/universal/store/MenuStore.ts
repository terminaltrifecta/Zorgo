// zorgo/universal/store/MenuStore.ts

import { create } from "zustand";
import {
	Category,
	Component,
	ItemVariant,
	MenuItem,
	Rule,
} from "../interfaces";
import { supabase } from "../utils/supabase";
import {
	fetchFranchiseMenu,
	getRemoteMenuLastUpdated,
} from "../utils/menuUtils";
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

export interface MenuState {
	logLevel: number;

	lastUpdatedAt: Date;
	franchiseId?: number;
	remoteMenuLastUpdated: () => Promise<Date>;

	// functions
	start: (franchiseId?: number) => Promise<void>;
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
				lastUpdatedAt: new Date(0),

				setFranchiseId: (franchiseId: number) => set({ franchiseId }),

				remoteMenuLastUpdated: async () => {
					try {
						return await getRemoteMenuLastUpdated(supabase);
					} catch (error) {
						if (get().logLevel <= 2) {
							console.warn(error, "error getting menu last updated");
						}
						throw new Error("error getting menu last updated");
					}
				},

				start: async (passedFranchiseId) => {
					const franchiseId =
						passedFranchiseId ??
						(get().franchiseId || useLocationStore.getState().franchiseId);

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

					set({ franchiseId });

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

					try {
						const menu = await fetchFranchiseMenu(supabase, franchiseId);

						set(
							{
								items: menu.items,
								categories: menu.categories,
								components: menu.components,
								rules: menu.rules,
							},
							false,
							"refreshLocalMenu",
						);

						LogStore.getState().info(
							"[Menu] Refreshed: " +
								menu.items.length +
								" items, " +
								menu.categories.length +
								" categories",
						);
						set({ lastUpdatedAt: new Date() });
					} catch (error) {
						if (get().logLevel <= 2) {
							console.warn(error, "error refreshing menu");
						}
						LogStore.getState().error("[Menu] Failed to refresh menu");
						LogStore.getState().reportError(
							error instanceof Error ? error : new Error("error refreshing menu"),
							true,
						);
						throw error;
					}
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
