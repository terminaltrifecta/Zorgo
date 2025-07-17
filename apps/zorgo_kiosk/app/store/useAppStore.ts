import { create } from "zustand";
import { persist, devtools } from "zustand/middleware";
import { Session } from "@supabase/supabase-js";
import {
  MenuItemData,
  CategoryData,
  ComponentData,
  Location,
} from "../interfaces";
import { supabase } from "../supabase/supabase";
import { router } from "expo-router";

interface AppState {
  // Auth state
  currentSession: Session | null;
  timeInitialized: number;
  displayMainContent: boolean;
  loginStatus: "logged_out" | "pending" | "logged_in" | "failed";
  isRefreshing: boolean;
  isOAuthInProgress: boolean;
  franchiseId: number | null;

  // Menu state
  menuItems: MenuItemData[];
  categories: CategoryData[];
  components: ComponentData[];
  availableLocations: Location[];
  selectedLocation: Location | null;
  menuStatus: "idle" | "loading" | "succeeded" | "failed";
  menuError: string | null;

  // Printer state
  printers: any[];
  selectedPrinter: any | null;
  isDiscovering: boolean;
  printerConnectionStatus:
    | "disconnected"
    | "connecting"
    | "connected"
    | "error";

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
  logout: () => Promise<void>;
  initializeAuth: () => Promise<void>;
  getCurrentSession: () => Promise<void>;

  // Menu actions
  setMenuItems: (items: MenuItemData[]) => void;
  setCategories: (categories: CategoryData[]) => void;
  setComponents: (components: ComponentData[]) => void;
  setAvailableLocations: (locations: Location[]) => void;
  setSelectedLocation: (location: Location | null) => void;
  setMenuStatus: (status: "idle" | "loading" | "succeeded" | "failed") => void;
  setMenuError: (error: string | null) => void;
  fetchMenuItems: (franchiseId: number) => Promise<void>;
  fetchCategories: (franchiseId: number) => Promise<void>;
  fetchComponents: (franchiseId: number) => Promise<void>;
  fetchAvailableLocations: () => Promise<void>;

  // Printer actions
  setPrinters: (printers: any[]) => void;
  setSelectedPrinter: (printer: any | null) => void;
  setIsDiscovering: (discovering: boolean) => void;
  setPrinterConnectionStatus: (
    status: "disconnected" | "connecting" | "connected" | "error"
  ) => void;
  discoverPrinters: () => Promise<void>;
  connectToPrinter: (printer: any) => Promise<void>;
  disconnectPrinter: () => Promise<void>;
  printReceipt: (receiptData: any) => Promise<void>;

  // Computed values
  getMenuItemById: (itemId: number) => MenuItemData | undefined;
  getMenuItemsByCategory: (categoryId: number) => MenuItemData[];
  getCategoryById: (categoryId: number) => CategoryData | undefined;
  isPrinterConnected: () => boolean;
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
        availableLocations: [],
        selectedLocation: null,
        menuStatus: "idle",
        menuError: null,

        // Initial printer state
        printers: [],
        selectedPrinter: null,
        isDiscovering: false,
        printerConnectionStatus: "disconnected",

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
        setLoginStatus: (status) => set({ loginStatus: status }),
        setIsRefreshing: (refreshing) => set({ isRefreshing: refreshing }),
        setIsOAuthInProgress: (inProgress) =>
          set({ isOAuthInProgress: inProgress }),
        setFranchiseId: (franchiseId) => set({ franchiseId }),
        setTimeInitialized: (time) => set({ timeInitialized: time }),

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
          const { setLoginStatus, setSession, setIsOAuthInProgress } = get();

          try {
            setLoginStatus("pending");

            const { data: sessionData, error: sessionError } =
              await supabase.auth.getSession();
            if (sessionError) throw sessionError;

            if (sessionData?.session) {
              setSession(sessionData.session);
              setLoginStatus("logged_in");
              console.log(
                "[AUTH] Existing session found, checking location status"
              );
              console.log("[AUTH] Session details:", {
                userId: sessionData.session.user?.id,
                email: sessionData.session.user?.email,
                expiresAt: sessionData.session.expires_at,
              });

              // Handle routing manually since we removed aggressive middleware
              const currentState = get();
              if (!currentState.franchiseId) {
                console.log(
                  "[AUTH] No location selected, redirecting to location select"
                );
                router.replace("/pages/locationSelect");
              } else {
                console.log("[AUTH] Has location, redirecting to kiosk");
                router.replace("/pages/phoneLookup");
              }
              return;
            }

            // Set OAuth in progress before starting OAuth flow
            setIsOAuthInProgress(true);
            console.log(
              "[AUTH] Starting OAuth flow - middleware will be paused"
            );

            const { error } = await supabase.auth.signInWithOAuth({
              provider: "google",
              options: {
                redirectTo: "http://localhost:8081/authcallback",
                queryParams: { prompt: "consent" },
              },
            });

            if (error) throw error;

            // Note: OAuth success is handled by auth state change listener
            // isOAuthInProgress will be reset when session is established
          } catch (error: any) {
            console.error("Google login failed:", error);
            setLoginStatus("failed");
            setIsOAuthInProgress(false); // Reset OAuth state on error
          }
        },

        logout: async () => {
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
          const { setSession, setTimeInitialized, getCurrentSession } = get();

          setTimeInitialized(Date.now());
          await getCurrentSession();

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

        // Menu actions
        setMenuItems: (items) => set({ menuItems: items }),
        setCategories: (categories) => set({ categories }),
        setComponents: (components) => set({ components }),
        setAvailableLocations: (locations) =>
          set({ availableLocations: locations }),
        setSelectedLocation: (location) => set({ selectedLocation: location }),
        setMenuStatus: (status) => set({ menuStatus: status }),
        setMenuError: (error) => set({ menuError: error }),

        fetchMenuItems: async (franchiseId: number) => {
          const { setMenuStatus, setMenuError, setMenuItems } = get();

          try {
            setMenuStatus("loading");
            setMenuError(null);

            const { data, error } = await supabase
              .schema("staging")
              .from("base_items")
              .select(
                `
              *,
              items:items(
                item_id,
                base_item_id,
                name,
                price,
                status_id,
                image
              ),
              rules:rules(
                rule_id,
                category_id,
                item_id,
                group_name,
                min_selection,
                max_selection,
                included_quantity,
                options:rule_options(
                  option_id,
                  rule_id,
                  component_id,
                  upcharge_price,
                  component:components(*)
                )
              )
            `
              )
              .eq("franchise_id", franchiseId)
              .eq("status_id", 1);

            if (error) throw error;

            const transformedItems: MenuItemData[] = (data || []).map(
              (item) => ({
                base_item_id: item.base_item_id,
                franchise_id: item.franchise_id,
                name: item.name,
                category_id: item.category_id,
                status_id: item.status_id,
                variants:
                  item.items?.map((variant: any) => ({
                    item_id: variant.item_id,
                    base_item_id: variant.base_item_id,
                    name: variant.name,
                    price: variant.price / 100,
                    status_id: variant.status_id,
                    image: variant.image,
                  })) || [],
                rules:
                  item.rules?.map((rule: any) => ({
                    rule_id: rule.rule_id,
                    category_id: rule.category_id,
                    item_id: rule.item_id,
                    group_name: rule.group_name,
                    min_selection: rule.min_selection,
                    max_selection: rule.max_selection,
                    included_quantity: rule.included_quantity,
                    options:
                      rule.options?.map((option: any) => ({
                        option_id: option.option_id,
                        rule_id: option.rule_id,
                        component_id: option.component_id,
                        upcharge_price: option.upcharge_price,
                        component: option.component,
                      })) || [],
                  })) || [],
              })
            );

            setMenuItems(transformedItems);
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
              .schema("staging")
              .from("categories")
              .select("*")
              .eq("franchise_id", franchiseId);

            if (error) throw error;
            set({ categories: data || [] });
          } catch (error: any) {
            console.error("Failed to fetch categories:", error);
            set({ menuError: error.message });
          }
        },

        fetchComponents: async (franchiseId: number) => {
          try {
            const { data, error } = await supabase
              .schema("staging")
              .from("components")
              .select("*")
              .eq("franchise_id", franchiseId);

            if (error) throw error;
            set({ components: data || [] });
          } catch (error: any) {
            console.error("Failed to fetch components:", error);
            set({ menuError: error.message });
          }
        },

        fetchAvailableLocations: async () => {
          try {
            console.log("[LOCATIONS] Starting to fetch available locations...");

            const { data, error } = await supabase
              .schema("staging")
              .from("locations")
              .select("*");

            console.log("[LOCATIONS] Supabase response:", { data, error });

            if (error) throw error;

            console.log(
              "[LOCATIONS] Successfully fetched locations:",
              data?.length || 0,
              "locations"
            );
            console.log(
              "[LOCATIONS] Location details:",
              JSON.stringify(data, null, 2)
            );

            set({ availableLocations: data || [] });
          } catch (error: any) {
            console.error("[LOCATIONS] Failed to fetch locations:", error);
            set({ menuError: error.message });
          }
        },

        // Printer actions
        setPrinters: (printers) => set({ printers }),
        setSelectedPrinter: (printer) => {
          set({
            selectedPrinter: printer,
            printerConnectionStatus: printer ? "connected" : "disconnected",
          });
        },
        setIsDiscovering: (discovering) => set({ isDiscovering: discovering }),
        setPrinterConnectionStatus: (status) =>
          set({ printerConnectionStatus: status }),

        discoverPrinters: async () => {
          const { setIsDiscovering, setPrinters } = get();

          try {
            setIsDiscovering(true);
            console.log("[PRINTER] Starting printer discovery...");

            await new Promise((resolve) => setTimeout(resolve, 2000));

            const mockPrinters = [
              {
                id: "mock_printer_1",
                name: "Star TSP143III LAN",
                modelName: "TSP143III",
                interfaceType: "LAN",
                connectionSettings: { identifier: "192.168.1.100" },
              },
            ];

            setPrinters(mockPrinters);
            console.log("[PRINTER] Discovery completed");
          } catch (error: any) {
            console.error("[PRINTER] Discovery failed:", error);
            setPrinters([]);
          } finally {
            setIsDiscovering(false);
          }
        },

        connectToPrinter: async (printer) => {
          const { setPrinterConnectionStatus, setSelectedPrinter } = get();

          try {
            setPrinterConnectionStatus("connecting");
            console.log("[PRINTER] Connecting to printer:", printer);

            await new Promise((resolve) => setTimeout(resolve, 1000));

            setSelectedPrinter(printer);
            setPrinterConnectionStatus("connected");
            console.log("[PRINTER] Successfully connected to printer");
          } catch (error: any) {
            console.error("[PRINTER] Connection failed:", error);
            setPrinterConnectionStatus("error");
            throw error;
          }
        },

        disconnectPrinter: async () => {
          const { setSelectedPrinter, setPrinterConnectionStatus } = get();

          try {
            console.log("[PRINTER] Disconnecting printer...");
            setSelectedPrinter(null);
            setPrinterConnectionStatus("disconnected");
            console.log("[PRINTER] Printer disconnected");
          } catch (error: any) {
            console.error("[PRINTER] Disconnection failed:", error);
            throw error;
          }
        },

        printReceipt: async (receiptData) => {
          const { isPrinterConnected } = get();

          if (!isPrinterConnected()) {
            throw new Error("No printer connected");
          }

          try {
            console.log("[PRINTER] Printing receipt...", receiptData);
            await new Promise((resolve) => setTimeout(resolve, 500));
            console.log("[PRINTER] Receipt printed successfully");
          } catch (error: any) {
            console.error("[PRINTER] Print failed:", error);
            throw error;
          }
        },

        // Computed values
        getMenuItemById: (itemId: number) => {
          const { menuItems } = get();
          return menuItems.find((item) => item.base_item_id === itemId);
        },

        getMenuItemsByCategory: (categoryId: number) => {
          const { menuItems } = get();
          return menuItems.filter((item) => item.category_id === categoryId);
        },

        getCategoryById: (categoryId: number) => {
          const { categories } = get();
          return categories.find(
            (category) => category.category_id === categoryId
          );
        },

        isPrinterConnected: () => {
          const { selectedPrinter, printerConnectionStatus } = get();
          return !!selectedPrinter && printerConnectionStatus === "connected";
        },
      }),
      {
        name: "app-storage",
        partialize: (state) => ({
          currentSession: state.currentSession,
          franchiseId: state.franchiseId,
          timeInitialized: state.timeInitialized,
          menuItems: state.menuItems,
          categories: state.categories,
          components: state.components,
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
