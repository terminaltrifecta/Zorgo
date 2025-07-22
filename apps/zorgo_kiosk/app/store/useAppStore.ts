import { create } from "zustand";
import { persist, devtools } from "zustand/middleware";
import { Session } from "@supabase/supabase-js";
import {
  MenuItem,
  Category,
  Component,
  Location as LocationInterface,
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
  availableLocations: LocationInterface[];
  selectedLocation: LocationInterface | null;
  menuItems: MenuItem[];
  categories: Category[];
  components: Component[];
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
  setMenuItems: (items: MenuItem[]) => void;
  setCategories: (categories: Category[]) => void;
  setComponents: (components: Component[]) => void;
  setMenuStatus: (status: "idle" | "loading" | "succeeded" | "failed") => void;
  setMenuError: (error: string | null) => void;
  fetchMenuItems: (franchiseId: number) => Promise<void>;
  fetchCategories: (franchiseId: number) => Promise<void>;
  fetchComponents: (franchiseId: number) => Promise<void>;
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
          const { setLoginStatus, setSession, setIsOAuthInProgress, setFranchiseId } = get();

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
          const { setSession, setTimeInitialized, getCurrentSession, getFranchiseId } = get();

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
          }
          catch (error: any) {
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
          try {
            const { data, error } = await supabase
              .from("base_items")
              .select("base_item_id, category_id, franchise_id, items (item_id, name, price)")
              .eq("franchise_id", franchiseId);
            if (error) throw error;
            
            const formattedMenuData = data as unknown as MenuItem[];
            console.log("[MENU] Menu items fetched successfully:", formattedMenuData);
            setMenuItems(formattedMenuData || []);
          }

           catch (error: any) {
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
