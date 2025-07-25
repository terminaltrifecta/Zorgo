import { create } from "zustand";
import { persist, devtools, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Session } from "@supabase/supabase-js";
import {
  MenuItem,
  BaseMenuItem,
  Category,
  Component,
  Location as LocationInterface,
  Rule,
} from "../interfaces";
import { supabase } from "../supabase/supabase";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as QueryParams from "expo-auth-session/build/QueryParams";

export interface AppState {
  // Auth state
  currentSession: Session | null;
  timeInitialized: number;
  displayMainContent: boolean;
  loginStatus: "logged_out" | "pending" | "logged_in" | "failed";
  isRefreshing: boolean;
  isOAuthInProgress: boolean;
  franchiseId: number | null;

  // Menu state
  availableLocations: LocationInterface[];
  selectedLocation: LocationInterface | null;
  menuItems: BaseMenuItem[];
  categories: Category[];
  components: Component[];
  rules: Rule[];
  menuStatus: "idle" | "loading" | "succeeded" | "failed";
  menuError: string | null;

  // Auth actions
  setSession: (session: Session | null) => void;
  setDisplayMainContent: (display: boolean) => void;
  setLoginStatus: (
    status: "logged_out" | "pending" | "logged_in" | "failed"
  ) => void;
  setIsRefreshing: (refreshing: boolean) => void;
  setIsOAuthInProgress: (inProgress: boolean) => void;
  setFranchiseId: (franchiseId: number | null) => void;
  setTimeInitialized: (time: number) => void;
  clearSession: () => void;
  loginWithGoogle: () => Promise<void>;
  logoutWithGoogle: () => Promise<void>;
  initializeAuth: () => Promise<void>;
  getCurrentSession: () => Promise<void>;
  getFranchiseId: () => Promise<void>;
  // Menu actions
  setMenuItems: (items: BaseMenuItem[]) => void;
  setCategories: (categories: Category[]) => void;
  setComponents: (components: Component[]) => void;
  setRules: (rules: Rule[]) => void;
  setMenuStatus: (status: "idle" | "loading" | "succeeded" | "failed") => void;
  setMenuError: (error: string | null) => void;
  fetchMenuItems: (franchiseId: number) => Promise<void>;
  fetchCategories: (franchiseId: number) => Promise<void>;
  fetchComponents: (franchiseId: number) => Promise<void>;
  fetchRules: (franchiseId: number) => Promise<void>;
  fetchAvailableLocations: () => Promise<void>;
}

// Auth guard rules moved to route-based protection in index.tsx

export const useAppStore = create<AppState>()(
  devtools(
    persist(
      (set, get) => ({
        // Initial auth state
        currentSession: null,
        timeInitialized: 0,
        displayMainContent: false,
        loginStatus: "logged_out",
        isRefreshing: false,
        isOAuthInProgress: false,
        franchiseId: null,

        // Initial menu state
        menuItems: [],
        categories: [],
        components: [],
        rules: [],
        availableLocations: [],
        selectedLocation: null,
        menuStatus: "idle",
        menuError: null,

        // Auth actions
        setSession: (session) => {
          set((state) => ({
            currentSession: session,
            loginStatus: session ? "logged_in" : "logged_out",
            displayMainContent: !!session,
            franchiseId: session ? state.franchiseId : null,
          }));
        },

        setDisplayMainContent: (display) =>
          set({ displayMainContent: display }),

        setLoginStatus: (status) => {
          set({ loginStatus: status });
        },

        setIsRefreshing: (refreshing) => {
          set({ isRefreshing: refreshing });
        },

        setIsOAuthInProgress: (inProgress) => {
          set({ isOAuthInProgress: inProgress });
        },

        setFranchiseId: (franchiseId) => {
          set({ franchiseId });
        },

        setTimeInitialized: (time) => {
          set({ timeInitialized: time });
        },

        clearSession: () => {
          set({
            currentSession: null,
            loginStatus: "logged_out",
            displayMainContent: false,
            isRefreshing: false,
            isOAuthInProgress: false,
            franchiseId: null,
          });
        },

        loginWithGoogle: async () => {
          const {
            setLoginStatus,
            setSession,
            setIsOAuthInProgress,
            setFranchiseId,
          } = get();

          try {
            setLoginStatus("pending");

            const { data: sessionData, error: sessionError } =
              await supabase.auth.getSession();
            if (sessionError) throw sessionError;

            if (sessionData?.session) {
              setSession(sessionData.session);
              setLoginStatus("logged_in");

              const currentState = get();
              if (!currentState.franchiseId) {
                router.replace("/pages/locationSelect");
              } else {
                router.replace("/pages/phoneLookup");
              }
              return;
            }

            setIsOAuthInProgress(true);

            // Complete auth session for web
            WebBrowser.maybeCompleteAuthSession();

            const redirectTo = "zorgokiosk://authcallback";

            const { data, error } = await supabase.auth.signInWithOAuth({
              provider: "google",
              options: {
                redirectTo,
                skipBrowserRedirect: true,
                queryParams: { prompt: "consent" },
              },
            });

            if (error) throw error;

            const res = await WebBrowser.openAuthSessionAsync(
              data?.url ?? "",
              redirectTo
            );

            if (res.type === "success") {
              const { params, errorCode } = QueryParams.getQueryParams(res.url);

              if (errorCode) throw new Error(errorCode);
              const { access_token, refresh_token } = params;

              if (!access_token) return;

              const { data: sessionData, error: sessionError } =
                await supabase.auth.setSession({
                  access_token,
                  refresh_token,
                });

              if (sessionError) throw sessionError;

              setSession(sessionData.session);
              setLoginStatus("logged_in");
              setIsOAuthInProgress(false);

              const currentState = get();
              if (!currentState.franchiseId) {
                router.replace("/pages/locationSelect");
              } else {
                router.replace("/pages/phoneLookup");
              }
            } else if (res.type === "cancel") {
              console.log("User cancelled Google login");
              setLoginStatus("logged_out");
              setIsOAuthInProgress(false);
            } else {
              console.log("Google login dismissed or failed:", res.type);
              setLoginStatus("failed");
              setIsOAuthInProgress(false);
            }
          } catch (error: any) {
            console.error("Google login failed:", error);
            setLoginStatus("failed");
            setIsOAuthInProgress(false);

            // Additional error logging for debugging
            if (error.message?.includes("UserCancel")) {
              console.log("User cancelled the authentication flow");
            } else if (error.message?.includes("timeout")) {
              console.log("Authentication flow timed out");
            }
          }
        },

        logoutWithGoogle: async () => {
          try {
            const { error } = await supabase.auth.signOut();
            if (error) throw error;
          } catch (error: any) {
            console.error("Logout failed:", error);
          }
        },

        getCurrentSession: async () => {
          const { setSession, setLoginStatus, setIsRefreshing } = get();

          try {
            setIsRefreshing(true);
            const { data, error } = await supabase.auth.getSession();

            if (error) {
              setLoginStatus("failed");
              setSession(null);
            } else {
              setSession(data.session);
            }
          } catch (error: any) {
            console.error("Failed to get session:", error);
            setLoginStatus("failed");
            setSession(null);
          } finally {
            setIsRefreshing(false);
          }
        },

        initializeAuth: async () => {
          const {
            setSession,
            setTimeInitialized,
            getCurrentSession,
            getFranchiseId,
          } = get();

          setTimeInitialized(Date.now());
          await getCurrentSession();
          await getFranchiseId();

          supabase.auth.onAuthStateChange((event, session) => {
            console.log(
              "Auth event:",
              event,
              session ? "Session exists" : "No session"
            );
            const { setIsOAuthInProgress } = get();

            switch (event) {
              case "SIGNED_IN":
              case "TOKEN_REFRESHED":
              case "INITIAL_SESSION":
                setSession(session);
                // Reset OAuth state when user successfully signs in
                if (event === "SIGNED_IN") {
                  setIsOAuthInProgress(false);
                  console.log(
                    "[AUTH] OAuth flow completed successfully - middleware re-enabled"
                  );
                }
                break;
              case "SIGNED_OUT":
                setSession(null);
                setIsOAuthInProgress(false); // Also reset on sign out
                break;
            }
          });
        },

        getFranchiseId: async () => {
          const { currentSession, setFranchiseId } = get();
          if (!currentSession) throw new Error("No session found");
          try {
            const { data, error } = await supabase
              .from("franchises")
              .select("*")
              .eq("manager_id", currentSession.user?.id)
              .single();
            if (error) throw error;
            setFranchiseId(data.franchise_id);
          } catch (error: any) {
            console.error("Failed to fetch franchise ID:", error);
          }
        },

        // Menu actions
        setMenuItems: (items) => {
          set({ menuItems: items });
        },

        setCategories: (categories) => {
          set({ categories });
        },

        setComponents: (components) => {
          set({ components });
        },

        setRules: (rules) => {
          set({ rules });
        },

        setAvailableLocations: (locations: LocationInterface[]) => {
          set({ availableLocations: locations });
        },

        setSelectedLocation: (location: LocationInterface) => {
          set({ selectedLocation: location });
        },

        setMenuStatus: (status) => {
          set({ menuStatus: status });
        },

        setMenuError: (error) => {
          set({ menuError: error });
        },

        fetchMenuItems: async (franchiseId: number) => {
          const { setMenuStatus, setMenuError, setMenuItems } = get();
          setMenuStatus("loading");
          try {
            const { data, error } = await supabase
              .from("base_items")
              .select(
                `
                base_item_id, 
                category_id, 
                franchise_id, 
                name,
                items (item_id, name, price)
              `
              )
              .eq("franchise_id", franchiseId);
            if (error) throw error;

            // Format data to match BaseMenuItem interface
            const formattedMenuData =
              data?.map((baseItem) => ({
                base_item_id: baseItem.base_item_id,
                category_id: baseItem.category_id,
                franchise_id: baseItem.franchise_id,
                name: baseItem.name,
                items: baseItem.items || [],
              })) || [];

            console.log(
              "[MENU] Base items fetched successfully:",
              formattedMenuData
            );
            setMenuItems(formattedMenuData);
            setMenuStatus("succeeded");
          } catch (error: any) {
            console.error("Failed to fetch menu items:", error);
            setMenuError(error.message);
            setMenuStatus("failed");
          }
        },

        fetchCategories: async (franchiseId: number) => {
          try {
            const { data, error } = await supabase
              .from("categories")
              .select("*")
              .eq("franchise_id", franchiseId);

            if (error) throw error;
            const formattedCategories = data.map((category) => ({
              categoryId: category.category_id,
              name: category.name,
            }));
            set({ categories: formattedCategories || [] });
          } catch (error: any) {
            console.error("Failed to fetch categories:", error);
            set({ menuError: error.message });
          }
        },

        fetchComponents: async (franchiseId: number) => {
          try {
            const { data, error } = await supabase
              .from("components")
              .select("*")
              .eq("franchise_id", franchiseId);
            if (error) throw error;
            const formattedComponents = data as Component[];
            set({ components: formattedComponents || [] });
          } catch (error: any) {
            set({ menuError: error.message });
          }
        },

        fetchRules: async (franchiseId: number) => {
          try {
            const { menuItems, categories } = get();
            if (!menuItems.length || !categories.length) {
              console.log(
                "No menu items or categories loaded yet, skipping rules fetch"
              );
              return;
            }

            // Get all category_ids from base items
            const allCategoryIds = [
              ...new Set(menuItems.map((baseItem) => baseItem.category_id)),
            ];

            // Get all item_ids from all variants
            const allItemIds = menuItems.flatMap((baseItem) =>
              baseItem.items.map((item) => item.item_id)
            );

            if (allCategoryIds.length === 0 && allItemIds.length === 0) {
              console.log(
                "No category IDs or item IDs found, skipping rules fetch"
              );
              return;
            }

            console.log(
              "[RULES] Fetching rules for categories:",
              allCategoryIds
            );
            console.log("[RULES] Fetching rules for items:", allItemIds);

            const { data, error } = await supabase
              .from("item_rules")
              .select(
                `
                rule_id,
                category_id,
                item_id,
                group_name,
                min_selection,
                max_selection,
                included_quantity,
                rule_components (
                  option_id,
                  component_id,
                  upcharge_price,
                  components (
                    id,
                    name,
                    component_type_id,
                    serving_weight
                  )
                )
              `
              )
              .or(
                `category_id.in.(${allCategoryIds.join(",")}),item_id.in.(${allItemIds.join(",")})`
              );

            if (error) throw error;

            const formattedRules = data.map((rule) => ({
              ...rule,
              components:
                rule.rule_components?.map((rc) => ({
                  component_id: rc.component_id,
                  name:
                    (rc.components as any)?.name ||
                    `Component ${rc.component_id}`,
                  upcharge_price: rc.upcharge_price || 0,
                })) || [],
            }));

            console.log(
              "[RULES] Fetched category-based rules:",
              formattedRules
            );
            set({ rules: formattedRules });
          } catch (error: any) {
            console.error("Failed to fetch rules:", error);
            set({ menuError: error.message });
          }
        },

        fetchAvailableLocations: async () => {
          try {
            console.log("[LOCATIONS] Starting to fetch available locations...");

            const { data, error } = await supabase
              .from("locations")
              .select("*");

            console.log("[LOCATIONS] Supabase response:", { data, error });

            if (error) throw error;

            console.log(
              "[LOCATIONS] Successfully fetched locations:",
              data?.length || 0,
              "locations"
            );

            set({ availableLocations: data || [] });
          } catch (error: any) {
            console.error("[LOCATIONS] Failed to fetch locations:", error);
            set({ menuError: error.message });
          }
        },

        getCategoryById: (categoryId: number) => {
          const { categories } = get();
          return categories.find(
            (category) => category.categoryId === categoryId
          );
        },
      }),
      {
        name: "app-storage",
        storage: createJSONStorage(() => AsyncStorage),
        partialize: (state) => ({
          currentSession: state.currentSession,
          franchiseId: state.franchiseId,
          timeInitialized: state.timeInitialized,
          menuItems: state.menuItems,
          categories: state.categories,
          components: state.components,
          rules: state.rules,
          availableLocations: state.availableLocations,
          selectedLocation: state.selectedLocation,
        }),
      }
    ),
    {
      name: "app-store",
    }
  )
);
