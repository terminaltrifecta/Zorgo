import { create } from "zustand";
import { supabase } from "@/lib/supabase";

// Database-aligned interfaces
export interface ReceiptComponent {
  component_id: string;
  component_type: string;
  name: string;
  default_properties: Record<string, any>;
}

export interface ReceiptTemplate {
  template_id: string;
  franchise_id: string;
  purpose: string;
  template_name: string;
}

export interface ReceiptLayout {
  layout_id: string;
  template_id: string;
  component_id: string;
  display_order: number;
  properties: Record<string, any>;
}

export type TemplateType = "KITCHEN_ORDER" | "CUSTOMER_SALE" | "SUPPLIER_ORDER";

interface ReceiptBuilderStore {
  // Data tables
  receiptComponents: ReceiptComponent[];
  receiptTemplates: ReceiptTemplate[];
  receiptLayouts: ReceiptLayout[];

  // Loading states
  isLoadingComponents: boolean;
  isLoadingTemplates: boolean;
  isSavingTemplate: boolean;

  // UI State
  activeTemplateId: string;
  selectedLayoutId: string | null;
  mode: "simple" | "advanced";

  // Data fetching actions
  fetchReceiptComponents: () => Promise<void>;
  fetchReceiptTemplates: () => Promise<void>;
  fetchReceiptLayouts: () => Promise<void>;

  // Template management actions
  createNewTemplate: (
    templateName: string,
    templateType: TemplateType
  ) => Promise<string | null>;
  saveTemplate: () => Promise<boolean>;
  deleteTemplate: (templateId: string) => Promise<boolean>;

  // Actions
  setMode: (mode: "simple" | "advanced") => void;
  setActiveTemplate: (templateId: string) => void;
  setSelectedLayout: (layoutId: string | null) => void;
  updateLayoutProperties: (
    layoutId: string,
    properties: Record<string, any>
  ) => void;
  addComponentToTemplate: (componentId: string) => void;
  removeComponentFromTemplate: (layoutId: string) => void;
  reorderComponents: (layoutId: string, newOrder: number) => void;
  reorderComponentsInTemplate: (draggedId: string, targetId: string) => void;

  // Computed getters
  getActiveTemplate: () => ReceiptTemplate | null;
  getActiveLayouts: () => ReceiptLayout[];
  getSelectedLayout: () => ReceiptLayout | null;
  getSelectedComponent: () => ReceiptComponent | null;
}

export const useReceiptBuilderStore = create<ReceiptBuilderStore>(
  (set, get) => ({
    // Initial data
    receiptComponents: [],
    receiptTemplates: [],
    receiptLayouts: [],

    // Loading states
    isLoadingComponents: false,
    isLoadingTemplates: false,
    isSavingTemplate: false,

    // Initial UI state
    activeTemplateId: "",
    selectedLayoutId: null,
    mode: "simple",

    // Data fetching actions
    fetchReceiptComponents: async () => {
      const state = get();

      // Don't refetch if we already have components
      if (state.receiptComponents.length > 0) {
        return;
      }

      set({ isLoadingComponents: true });

      try {
        console.log("Fetching receipt components from staging schema...");

        // Use schema parameter to access staging schema
        let { data, error } = await supabase
          .schema("staging")
          .from("receipt_components")
          .select("*")
          .order("component_type");

        // If staging schema fails, try public schema
        if (error) {
          console.log("Staging schema failed, trying public schema:", error);
          const result = await supabase
            .from("receipt_components")
            .select("*")
            .order("component_type");
          data = result.data;
          error = result.error;
        }

        if (error) {
          console.error("Error fetching receipt components:", error);
          // Set some default components so the UI doesn't break
          set({
            receiptComponents: [
              {
                component_id: "default_text",
                component_type: "TEXT",
                name: "Text Block",
                default_properties: { text: "Sample text", alignment: "left" },
              },
            ],
          });
          return;
        }

        if (!data || data.length === 0) {
          console.warn("No receipt components found in database");
          set({ receiptComponents: [] });
          return;
        }

        const components: ReceiptComponent[] = (data || []).map((row: any) => ({
          component_id: String(row.component_id), // Convert SERIAL to string
          component_type: row.component_type || row.type,
          name: row.name || row.component_name,
          default_properties:
            typeof row.default_properties === "string"
              ? JSON.parse(row.default_properties)
              : row.default_properties || {},
        }));

        console.log(
          "Successfully fetched",
          components.length,
          "receipt components"
        );
        set({ receiptComponents: components });
      } catch (error) {
        console.error("Exception fetching receipt components:", error);
        set({ receiptComponents: [] });
      } finally {
        set({ isLoadingComponents: false });
      }
    },

    fetchReceiptTemplates: async () => {
      set({ isLoadingTemplates: true });

      try {
        console.log("Fetching receipt templates from staging schema...");

        // Use schema parameter to access staging schema
        let { data, error } = await supabase
          .schema("staging")
          .from("receipt_templates")
          .select("*")
          .order("template_name");

        // If staging schema fails, try public schema
        if (error) {
          console.log("Staging schema failed, trying public schema:", error);
          const result = await supabase
            .from("receipt_templates")
            .select("*")
            .order("template_name");
          data = result.data;
          error = result.error;
        }

        if (error) {
          console.error("Error fetching receipt templates:", error);
          // Create a default template so the UI doesn't break
          const defaultTemplate = {
            template_id: "default_template",
            franchise_id: "default_franchise",
            purpose: "CUSTOMER_SALE",
            template_name: "Default Template",
          };
          set({
            receiptTemplates: [defaultTemplate],
            activeTemplateId: "default_template",
          });
          return;
        }

        const templates: ReceiptTemplate[] = (data || []).map((row: any) => ({
          template_id: String(row.template_id), // Convert SERIAL to string
          franchise_id: String(row.franchise_id) || "default_franchise",
          purpose: row.purpose || "CUSTOMER_SALE",
          template_name: row.template_name || row.name,
        }));

        console.log(
          "Successfully fetched",
          templates.length,
          "receipt templates"
        );
        set({ receiptTemplates: templates });

        // Set first template as active if none selected
        const state = get();
        if (!state.activeTemplateId && templates.length > 0) {
          set({ activeTemplateId: templates[0]!.template_id });
        }
      } catch (error) {
        console.error("Exception fetching receipt templates:", error);
        const defaultTemplate = {
          template_id: "default_template",
          franchise_id: "default_franchise",
          purpose: "CUSTOMER_SALE",
          template_name: "Default Template",
        };
        set({
          receiptTemplates: [defaultTemplate],
          activeTemplateId: "default_template",
        });
      } finally {
        set({ isLoadingTemplates: false });
      }
    },

    fetchReceiptLayouts: async () => {
      try {
        console.log("Fetching receipt layouts from staging schema...");

        // Use schema parameter to access staging schema
        let { data, error } = await supabase
          .schema("staging")
          .from("receipt_layout")
          .select("*")
          .order("display_order");

        // If staging schema fails, try public schema
        if (error) {
          console.log("Staging schema failed, trying public schema:", error);
          const result = await supabase
            .from("receipt_layout")
            .select("*")
            .order("display_order");
          data = result.data;
          error = result.error;
        }

        if (error) {
          console.error("Error fetching receipt layouts:", error);
          set({ receiptLayouts: [] });
          return;
        }

        const layouts: ReceiptLayout[] = (data || []).map((row: any) => ({
          layout_id: String(row.layout_id), // Convert SERIAL to string
          template_id: String(row.template_id),
          component_id: String(row.component_id),
          display_order: row.display_order || 1,
          properties:
            typeof row.properties === "string"
              ? JSON.parse(row.properties)
              : row.properties || {},
        }));

        console.log("Successfully fetched", layouts.length, "receipt layouts");
        set({ receiptLayouts: layouts });
      } catch (error) {
        console.error("Exception fetching receipt layouts:", error);
        set({ receiptLayouts: [] });
      }
    },

    // Template management actions
    createNewTemplate: async (
      templateName: string,
      templateType: TemplateType
    ) => {
      try {
        const newTemplateId = `tmpl_${Date.now()}`;

        console.log("Creating new template:", {
          newTemplateId,
          templateName,
          templateType,
        });

        // Use schema parameter to access staging schema
        let { error } = await supabase
          .schema("staging")
          .from("receipt_templates")
          .insert({
            franchise_id: 1, // Use integer to match SERIAL type
            purpose: templateType,
            template_name: templateName,
          });

        // If staging schema fails, try public schema
        if (error) {
          console.log("Staging schema failed, trying public schema:", error);
          const result = await supabase.from("receipt_templates").insert({
            franchise_id: 1,
            purpose: templateType,
            template_name: templateName,
          });
          error = result.error;
        }

        if (error) {
          console.error("Error creating template:", error);
          return null;
        }

        // Fetch updated templates
        await get().fetchReceiptTemplates();

        // Find the newly created template (it will have the highest template_id due to SERIAL)
        const state = get();
        const newestTemplate = state.receiptTemplates.sort(
          (a, b) => parseInt(b.template_id) - parseInt(a.template_id)
        )[0];

        if (newestTemplate) {
          set({ activeTemplateId: newestTemplate.template_id });
          console.log(
            "Successfully created template:",
            newestTemplate.template_id
          );
          return newestTemplate.template_id;
        }

        return null;
      } catch (error) {
        console.error("Exception creating template:", error);
        return null;
      }
    },

    saveTemplate: async () => {
      const state = get();
      set({ isSavingTemplate: true });

      try {
        console.log("Saving template layouts for:", state.activeTemplateId);

        // Save all layouts for the active template
        const activeLayouts = state.receiptLayouts.filter(
          (l) => l.template_id === state.activeTemplateId
        );

        if (activeLayouts.length === 0) {
          console.log("No layouts to save");
          set({ isSavingTemplate: false });
          return true;
        }

        // Use schema parameter to access staging schema for delete
        let deleteError = await supabase
          .schema("staging")
          .from("receipt_layout")
          .delete()
          .eq("template_id", parseInt(state.activeTemplateId))
          .then((result) => result.error);

        // If staging schema fails, try public schema
        if (deleteError) {
          console.log("Staging schema failed for delete, trying public schema");
          deleteError = await supabase
            .from("receipt_layout")
            .delete()
            .eq("template_id", parseInt(state.activeTemplateId))
            .then((result) => result.error);
        }

        // Insert updated layouts
        const layoutsToInsert = activeLayouts.map((layout) => ({
          template_id: parseInt(layout.template_id),
          component_id: parseInt(layout.component_id),
          display_order: layout.display_order,
          properties: layout.properties,
        }));

        // Use schema parameter to access staging schema for insert
        let { error } = await supabase
          .schema("staging")
          .from("receipt_layout")
          .insert(layoutsToInsert);

        // If staging schema fails, try public schema
        if (error) {
          console.log("Staging schema failed for insert, trying public schema");
          const result = await supabase
            .from("receipt_layout")
            .insert(layoutsToInsert);
          error = result.error;
        }

        if (error) {
          console.error("Error saving template:", error);
          return false;
        }

        console.log("Template saved successfully");
        return true;
      } catch (error) {
        console.error("Exception saving template:", error);
        return false;
      } finally {
        set({ isSavingTemplate: false });
      }
    },

    deleteTemplate: async (templateId: string) => {
      try {
        console.log("Deleting template:", templateId);

        // Delete template layouts first (foreign key constraint)
        // Use schema parameter to access staging schema
        let deleteLayoutsError = await supabase
          .schema("staging")
          .from("receipt_layout")
          .delete()
          .eq("template_id", parseInt(templateId))
          .then((result) => result.error);

        // If staging schema fails, try public schema
        if (deleteLayoutsError) {
          await supabase
            .from("receipt_layout")
            .delete()
            .eq("template_id", parseInt(templateId));
        }

        // Delete template
        // Use schema parameter to access staging schema
        let { error } = await supabase
          .schema("staging")
          .from("receipt_templates")
          .delete()
          .eq("template_id", parseInt(templateId));

        // If staging schema fails, try public schema
        if (error) {
          const result = await supabase
            .from("receipt_templates")
            .delete()
            .eq("template_id", parseInt(templateId));
          error = result.error;
        }

        if (error) {
          console.error("Error deleting template:", error);
          return false;
        }

        // Remove from local state
        const state = get();
        const updatedTemplates = state.receiptTemplates.filter(
          (t) => t.template_id !== templateId
        );
        const updatedLayouts = state.receiptLayouts.filter(
          (l) => l.template_id !== templateId
        );

        set({
          receiptTemplates: updatedTemplates,
          receiptLayouts: updatedLayouts,
          activeTemplateId:
            updatedTemplates.length > 0 ? updatedTemplates[0]!.template_id : "",
          selectedLayoutId: null,
        });

        console.log("Template deleted successfully");
        return true;
      } catch (error) {
        console.error("Exception deleting template:", error);
        return false;
      }
    },

    // UI Actions
    setMode: (mode: "simple" | "advanced") => {
      set({ mode });
    },

    setActiveTemplate: (templateId: string) => {
      set({ activeTemplateId: templateId, selectedLayoutId: null });
    },

    setSelectedLayout: (layoutId: string | null) => {
      set({ selectedLayoutId: layoutId });
    },

    updateLayoutProperties: (
      layoutId: string,
      properties: Record<string, any>
    ) => {
      set((state) => ({
        receiptLayouts: state.receiptLayouts.map((layout) =>
          layout.layout_id === layoutId ? { ...layout, properties } : layout
        ),
      }));
    },

    addComponentToTemplate: (componentId: string) => {
      const state = get();
      const existingLayouts = state.receiptLayouts.filter(
        (l) => l.template_id === state.activeTemplateId
      );
      const nextOrder =
        Math.max(...existingLayouts.map((l) => l.display_order), 0) + 1;

      const newLayout: ReceiptLayout = {
        layout_id: `layout_${Date.now()}`,
        template_id: state.activeTemplateId,
        component_id: componentId,
        display_order: nextOrder,
        properties: {},
      };

      set((state) => ({
        receiptLayouts: [...state.receiptLayouts, newLayout],
      }));
    },

    removeComponentFromTemplate: (layoutId: string) => {
      set((state) => {
        const layoutToRemove = state.receiptLayouts.find(
          (l) => l.layout_id === layoutId
        );
        if (!layoutToRemove) return state;

        // Remove the layout
        const filteredLayouts = state.receiptLayouts.filter(
          (l) => l.layout_id !== layoutId
        );

        // Renumber remaining layouts in the same template to prevent gaps
        const renumberedLayouts = filteredLayouts.map((layout) => {
          if (layout.template_id === layoutToRemove.template_id) {
            const sameTemplateLayouts = filteredLayouts
              .filter((l) => l.template_id === layout.template_id)
              .sort((a, b) => a.display_order - b.display_order);
            const newOrder =
              sameTemplateLayouts.findIndex(
                (l) => l.layout_id === layout.layout_id
              ) + 1;
            return { ...layout, display_order: newOrder };
          }
          return layout;
        });

        console.log("Removed component and renumbered remaining components");

        return {
          receiptLayouts: renumberedLayouts,
          selectedLayoutId:
            state.selectedLayoutId === layoutId ? null : state.selectedLayoutId,
        };
      });
    },

    reorderComponents: (layoutId: string, newOrder: number) => {
      set((state) => ({
        receiptLayouts: state.receiptLayouts.map((layout) =>
          layout.layout_id === layoutId
            ? { ...layout, display_order: newOrder }
            : layout
        ),
      }));
    },

    reorderComponentsInTemplate: (draggedId: string, targetId: string) => {
      set((state) => {
        const activeTemplateId = state.activeTemplateId;
        const activeLayouts = state.receiptLayouts
          .filter((l) => l.template_id === activeTemplateId)
          .sort((a, b) => a.display_order - b.display_order);

        const draggedIndex = activeLayouts.findIndex(
          (l) => l.layout_id === draggedId
        );
        const targetIndex = activeLayouts.findIndex(
          (l) => l.layout_id === targetId
        );

        if (draggedIndex === -1 || targetIndex === -1) return state;

        // Create a new ordered array by moving the dragged item to the target position
        const reorderedLayouts = [...activeLayouts];
        const [draggedItem] = reorderedLayouts.splice(draggedIndex, 1);
        if (!draggedItem) return state;
        reorderedLayouts.splice(targetIndex, 0, draggedItem);

        // Create new layouts array with fresh sequential display_order values
        const newLayouts = state.receiptLayouts.map((layout) => {
          if (layout.template_id !== activeTemplateId) {
            return layout; // Keep layouts from other templates unchanged
          }

          // Find this layout's new position in the reordered array
          const newIndex = reorderedLayouts.findIndex(
            (l) => l.layout_id === layout.layout_id
          );
          if (newIndex !== -1) {
            return {
              ...layout,
              display_order: newIndex + 1, // 1-based ordering
            };
          }
          return layout;
        });

        console.log(
          "Reordered components:",
          reorderedLayouts.map((l, index) => `${l.layout_id}: ${index + 1}`)
        );

        return { receiptLayouts: newLayouts };
      });
    },

    // Computed getters
    getActiveTemplate: () => {
      const state = get();
      return (
        state.receiptTemplates.find(
          (t) => t.template_id === state.activeTemplateId
        ) || null
      );
    },

    getActiveLayouts: () => {
      const state = get();
      return state.receiptLayouts
        .filter((l) => l.template_id === state.activeTemplateId)
        .sort((a, b) => a.display_order - b.display_order);
    },

    getSelectedLayout: () => {
      const state = get();
      return (
        state.receiptLayouts.find(
          (l) => l.layout_id === state.selectedLayoutId
        ) || null
      );
    },

    getSelectedComponent: () => {
      const state = get();
      const selectedLayout = state.receiptLayouts.find(
        (l) => l.layout_id === state.selectedLayoutId
      );
      if (!selectedLayout) return null;
      return (
        state.receiptComponents.find(
          (c) => c.component_id === selectedLayout.component_id
        ) || null
      );
    },
  })
);
