import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { supabase } from "@/lib/supabase";

// Types
export interface DashboardWidget {
  id: number;
  name: string;
  description: string;
  width: number;
  height: number;
  component_key: string;
  default_config: Record<string, any>;
}

export interface LayoutWidget {
  i: string; // Unique instance ID
  x: number;
  y: number;
  w: number;
  h: number;
  widget_id: number;
  component_key: string;
  config: Record<string, any>;
  static?: boolean;
}

export interface UserSettings {
  gridColumns: number;
  theme: "light" | "dark";
  compactMode: boolean;
  showGridLines: boolean;
}

interface DashboardState {
  // State
  availableWidgets: DashboardWidget[];
  layoutWidgets: LayoutWidget[];
  userSettings: UserSettings;
  isEditMode: boolean;
  isDragging: boolean;
  selectedWidget: string | null;
  isLoading: boolean;
  error: string | null;
  sidebarTab: string; // Added for sidebar compatibility
  selectedLocationId: number | "all";
  userLocations: { location_id: number; location_name: string }[];

  // Performance data
  timeRange: string;
  loading: boolean;
  performanceData: any[];
  locations: { location_id: number; location_name: string }[];

  // Location comparison data
  comparisonLocationIds: number[];
  locationData: Record<number, any[]>;

  // Actions
  init: (userId: string) => Promise<void>;
  fetchUserLayout: (userId: string) => Promise<void>;
  fetchAvailableWidgets: () => Promise<void>;
  saveLayoutConfig: (userId: string) => Promise<void>;
  updateUserSettings: (
    userId: string,
    settings: Partial<UserSettings>
  ) => Promise<void>;
  addWidgetToLayout: (widgetId: number) => void;
  removeWidgetFromLayout: (instanceId: string) => void;
  updateWidgetPosition: (instanceId: string, x: number, y: number, w?: number, h?: number) => void;
  updateWidgetConfig: (instanceId: string, config: Record<string, any>) => void;
  getWidgetDimensions: (
    widgetId: number
  ) => { width: number; height: number } | null;
  setEditMode: (enabled: boolean) => void;
  setDragging: (dragging: boolean) => void;
  selectWidget: (instanceId: string | null) => void;
  resetLayout: () => void;
  findAvailablePosition: (
    width: number,
    height: number
  ) => { x: number; y: number } | null;
  setSidebarTab: (tab: string) => void; // Added for sidebar compatibility
  setSelectedLocationId: (id: number | "all") => void;
  setUserLocations: (locs: { location_id: number; location_name: string }[]) => void;
  setTimeRange: (range: string) => void;
  setLocation: (id: number | null) => void;
  addComparison: (id: number) => void;
  removeComparison: (id: number) => void;
}

const DEFAULT_SETTINGS: UserSettings = {
  gridColumns: 6,
  theme: "light",
  compactMode: false,
  showGridLines: false,
};

const useDashboardStore = create<DashboardState>()(
  devtools(
    (set, get) => ({
      // Initial state
      availableWidgets: [],
      layoutWidgets: [],
      userSettings: DEFAULT_SETTINGS,
      isEditMode: false,
      isDragging: false,
      selectedWidget: null,
      isLoading: false,
      error: null,
      sidebarTab: "dashboard", // Added for sidebar compatibility
      selectedLocationId: "all",
      userLocations: [],

      // Performance data initial state
      timeRange: "year",
      loading: false,
      performanceData: [],
      locations: [],

      // Location comparison initial state
      comparisonLocationIds: [],
      locationData: {},

      // Initialize dashboard
      init: async (userId: string) => {
        set({ isLoading: true, error: null });
        try {
          await Promise.all([
            get().fetchAvailableWidgets(),
            get().fetchUserLayout(userId),
          ]);
        } catch (error) {
          console.error("Dashboard initialization error:", error);
          set({ error: "Failed to initialize dashboard" });
        } finally {
          set({ isLoading: false });
        }
      },

      // Fetch user's layout from database
      fetchUserLayout: async (userId: string) => {
        try {
          // Fetch layout
          const { data: layoutData, error: layoutError } = await supabase
            .schema("staging")
            .from("dashboard_layouts")
            .select("*")
            .eq("user_id", userId)
            .single();

          if (layoutError && layoutError.code !== "PGRST116") {
            throw layoutError;
          }

          // Fetch user settings
          const { data: settingsData, error: settingsError } = await supabase
            .schema("staging")
            .from("user_settings")
            .select("*")
            .eq("user_id", userId)
            .single();

          if (settingsError && settingsError.code !== "PGRST116") {
            throw settingsError;
          }

          set({
            layoutWidgets: layoutData?.layout_config || [],
            userSettings: settingsData?.settings || DEFAULT_SETTINGS,
          });
        } catch (error) {
          console.error("Error fetching user layout:", error);
          set({ error: "Failed to fetch layout" });
        }
      },

      // Fetch available widgets from database
      fetchAvailableWidgets: async () => {
        try {
          const { data, error } = await supabase
            .schema("staging")
            .from("dashboard_widgets")
            .select("*")
            .order("name");

          if (error) {
            console.error("❌ Database error:", error);
            throw error;
          }

          set({ availableWidgets: data || [] });
        } catch (error) {
          console.error("Error fetching widgets:", error);
          set({ error: "Failed to fetch widgets" });
        }
      },

      // Save layout to database
      saveLayoutConfig: async (userId: string) => {
        const { layoutWidgets } = get();

        try {
          const { error } = await supabase
            .schema("staging")
            .from("dashboard_layouts")
            .upsert(
              {
                user_id: userId,
                layout_config: layoutWidgets,
                updated_at: new Date().toISOString(),
              },
              {
                onConflict: "user_id",
              }
            );

          if (error) throw error;
        } catch (error) {
          console.error("Error saving layout:", error);
          set({ error: "Failed to save layout" });
        }
      },

      // Update user settings
      updateUserSettings: async (
        userId: string,
        settings: Partial<UserSettings>
      ) => {
        const newSettings = { ...get().userSettings, ...settings };

        try {
          const { error } = await supabase
            .schema("staging")
            .from("user_settings")
            .upsert(
              {
                user_id: userId,
                settings: newSettings,
                updated_at: new Date().toISOString(),
              },
              {
                onConflict: "user_id",
              }
            );

          if (error) throw error;

          set({ userSettings: newSettings });
        } catch (error) {
          console.error("Error updating settings:", error);
          set({ error: "Failed to update settings" });
        }
      },

      // Add widget to layout
      addWidgetToLayout: (widgetId: number) => {
        const { availableWidgets, layoutWidgets, userSettings } = get();

        // Prevent adding the same widget twice
        if (layoutWidgets.some((w) => w.widget_id === widgetId)) {
          return;
        }

        const widget = availableWidgets.find((w) => w.id === widgetId);

        if (!widget) return;

        // Find available position
        const position = get().findAvailablePosition(
          widget.width,
          widget.height
        );

        if (!position) {
          set({ error: "No available space for this widget" });
          return;
        }

        const newWidget: LayoutWidget = {
          i: `widget-${Date.now()}`,
          x: position.x,
          y: position.y,
          w: widget.width,
          h: widget.height,
          widget_id: widget.id,
          component_key: widget.component_key,
          config: widget.default_config,
        };

        set({ layoutWidgets: [...layoutWidgets, newWidget] });
      },

      // Remove widget from layout
      removeWidgetFromLayout: (instanceId: string) => {
        set((state) => {
          // Find the widget being removed to know its starting row (y)
          const removedWidget = state.layoutWidgets.find((w) => w.i === instanceId);
          if (!removedWidget) {
            return {
              layoutWidgets: state.layoutWidgets,
              selectedWidget: state.selectedWidget === instanceId ? null : state.selectedWidget,
            };
          }

          const rowRemoved = removedWidget.y; // top row index of removed widget

          // Remove the widget first
          let newLayout = state.layoutWidgets.filter((w) => w.i !== instanceId);

          // Check if the removed row is now completely empty (no widget occupies it)
          const rowStillOccupied = newLayout.some((w) =>
            // Does widget occupy the removed row?
            w.y <= rowRemoved && rowRemoved < w.y + (w.h || 1)
          );

          if (!rowStillOccupied) {
            // Shift every widget below the removed row up by one row
            newLayout = newLayout.map((w) =>
              w.y > rowRemoved ? { ...w, y: w.y - 1 } : w
            );
          }

          return {
            layoutWidgets: newLayout,
            selectedWidget: state.selectedWidget === instanceId ? null : state.selectedWidget,
          };
        });
      },

      // Update widget position
      updateWidgetPosition: (instanceId: string, x: number, y: number, w?: number, h?: number) => {
        set((state) => ({
          layoutWidgets: state.layoutWidgets.map((widget) =>
            widget.i === instanceId
              ? { ...widget, x, y, ...(w !== undefined && { w }), ...(h !== undefined && { h }) }
              : widget
          ),
        }));
      },

      // Update widget config
      updateWidgetConfig: (instanceId: string, config: Record<string, any>) => {
        set((state) => ({
          layoutWidgets: state.layoutWidgets.map((w) =>
            w.i === instanceId
              ? { ...w, config: { ...w.config, ...config } }
              : w
          ),
        }));
      },

      // Get widget dimensions
      getWidgetDimensions: (widgetId: number) => {
        const widget = get().availableWidgets.find((w) => w.id === widgetId);
        return widget ? { width: widget.width, height: widget.height } : null;
      },

      // Find available position for widget
      findAvailablePosition: (width: number, height: number) => {
        const { layoutWidgets, userSettings } = get();
        const cols = userSettings.gridColumns;
        const maxRows = 20; // Reasonable max height

        // Create occupancy map
        const occupancyMap: boolean[][] = Array(maxRows)
          .fill(null)
          .map(() => Array(cols).fill(false));

        // Mark occupied cells
        layoutWidgets.forEach((widget) => {
          for (
            let row = widget.y;
            row < widget.y + widget.h && row < maxRows;
            row++
          ) {
            for (
              let col = widget.x;
              col < widget.x + widget.w && col < cols;
              col++
            ) {
              if (row >= 0 && col >= 0) {
                occupancyMap[row]![col] = true;
              }
            }
          }
        });

        // Find first available position
        for (let y = 0; y <= maxRows - height; y++) {
          for (let x = 0; x <= cols - width; x++) {
            let canPlace = true;

            // Check if all required cells are free
            for (let dy = 0; dy < height && canPlace; dy++) {
              for (let dx = 0; dx < width && canPlace; dx++) {
                if (occupancyMap[y + dy]![x + dx]) {
                  canPlace = false;
                }
              }
            }

            if (canPlace) {
              return { x, y };
            }
          }
        }

        return null;
      },

      // UI state setters
      setEditMode: (enabled: boolean) =>
        set((state) => ({
          isEditMode: enabled,
          selectedWidget: enabled ? state.selectedWidget : null,
        })),
      setDragging: (dragging: boolean) => set({ isDragging: dragging }),
      selectWidget: (instanceId: string | null) =>
        set({ selectedWidget: instanceId }),

      // Reset layout
      resetLayout: () => {
        set({
          layoutWidgets: [],
          selectedWidget: null,
        });
      },

      // Sidebar compatibility
      setSidebarTab: (tab: string) => set({ sidebarTab: tab }),
      setSelectedLocationId: (id) => set({ selectedLocationId: id }),
      setUserLocations: (locs) => set({ userLocations: locs }),

      // Performance data actions
      setTimeRange: (range: string) => set({ timeRange: range }),
      setLocation: (id: number | null) =>
        set({ selectedLocationId: id === null ? "all" : id }),

      // Location comparison actions
      addComparison: (id: number) =>
        set((state) => ({
          comparisonLocationIds: [...state.comparisonLocationIds, id],
        })),
      removeComparison: (id: number) =>
        set((state) => ({
          comparisonLocationIds: state.comparisonLocationIds.filter(
            (locId) => locId !== id
          ),
        })),
    }),
    {
      name: "dashboard-store",
    }
  )
);

export default useDashboardStore;
