import { create } from "zustand";
import { supabase } from "@zorgo/universal";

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
      if (state.receiptComponents.length > 0) return;

      set({ isLoadingComponents: true });

      try {
        const { data, error } = await supabase
          .from("receipt_components")
          .select("*")
          .order("component_type");

        if (error) throw error;

        const components: ReceiptComponent[] = (data || []).map((row: any) => ({
          component_id: String(row.component_id),
          component_type: row.component_type || row.type,
          name: row.name || row.component_name,
          default_properties:
            typeof row.default_properties === "string"
              ? JSON.parse(row.default_properties)
              : row.default_properties || {},
        }));

        set({ receiptComponents: components });
      } catch (error) {
        console.error("Error fetching receipt components:", error);
      } finally {
        set({ isLoadingComponents: false });
      }
    },

    fetchReceiptTemplates: async () => {
      set({ isLoadingTemplates: true });

      try {
        const { data, error } = await supabase
          .from("receipt_templates")
          .select("*")
          .order("template_name");

        if (error) throw error;

        const templates: ReceiptTemplate[] = (data || []).map((row: any) => ({
          template_id: String(row.template_id),
          franchise_id: String(row.franchise_id),
          purpose: row.purpose || "CUSTOMER_SALE",
          template_name: row.template_name,
        }));

        set({ receiptTemplates: templates });

        const state = get();
        if (!state.activeTemplateId && templates.length > 0) {
          set({ activeTemplateId: templates[0]!.template_id });
        }
      } catch (error) {
        console.error("Error fetching receipt templates:", error);
      } finally {
        set({ isLoadingTemplates: false });
      }
    },

    fetchReceiptLayouts: async () => {
      try {
        const { data, error } = await supabase
          .from("receipt_layout")
          .select("*")
          .order("display_order");

        if (error) throw error;

        const layouts: ReceiptLayout[] = (data || []).map((row: any) => ({
          layout_id: String(row.layout_id),
          template_id: String(row.template_id),
          component_id: String(row.component_id),
          display_order: row.display_order || 1,
          properties:
            typeof row.properties === "string"
              ? JSON.parse(row.properties)
              : row.properties || {},
        }));

        set({ receiptLayouts: layouts });
      } catch (error) {
        console.error("Error fetching receipt layouts:", error);
      }
    },

    createNewTemplate: async (
      templateName: string,
      templateType: TemplateType
    ) => {
      try {
        const { data, error } = await supabase
          .from("receipt_templates")
          .insert({
            franchise_id: 1, // Default for now
            purpose: templateType,
            template_name: templateName,
          })
          .select()
          .single();

        if (error) throw error;

        await get().fetchReceiptTemplates();
        if (data) {
          set({ activeTemplateId: String(data.template_id) });
          return String(data.template_id);
        }
        return null;
      } catch (error) {
        console.error("Error creating template:", error);
        return null;
      }
    },

    saveTemplate: async () => {
      const state = get();
      if (!state.activeTemplateId) return false;

      set({ isSavingTemplate: true });

      try {
        const activeLayouts = state.receiptLayouts.filter(
          (l) => l.template_id === state.activeTemplateId
        );

        // Delete existing layouts for this template
        const { error: deleteError } = await supabase
          .from("receipt_layout")
          .delete()
          .eq("template_id", parseInt(state.activeTemplateId));

        if (deleteError) throw deleteError;

        if (activeLayouts.length > 0) {
          const layoutsToInsert = activeLayouts.map((layout) => ({
            template_id: parseInt(layout.template_id),
            component_id: parseInt(layout.component_id),
            display_order: layout.display_order,
            properties: layout.properties,
          }));

          const { error: insertError } = await supabase
            .from("receipt_layout")
            .insert(layoutsToInsert);

          if (insertError) throw insertError;
        }

        return true;
      } catch (error) {
        console.error("Error saving template:", error);
        return false;
      } finally {
        set({ isSavingTemplate: false });
      }
    },

    deleteTemplate: async (templateId: string) => {
      try {
        const { error: layoutError } = await supabase
          .from("receipt_layout")
          .delete()
          .eq("template_id", parseInt(templateId));

        if (layoutError) throw layoutError;

        const { error: templateError } = await supabase
          .from("receipt_templates")
          .delete()
          .eq("template_id", parseInt(templateId));

        if (templateError) throw templateError;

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

        return true;
      } catch (error) {
        console.error("Error deleting template:", error);
        return false;
      }
    },

    // UI Actions
    setMode: (mode: "simple" | "advanced") => set({ mode }),
    setActiveTemplate: (templateId: string) =>
      set({ activeTemplateId: templateId, selectedLayoutId: null }),
    setSelectedLayout: (layoutId: string | null) =>
      set({ selectedLayoutId: layoutId }),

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
      if (!state.activeTemplateId) return;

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
        const filteredLayouts = state.receiptLayouts.filter(
          (l) => l.layout_id !== layoutId
        );

        return {
          receiptLayouts: filteredLayouts,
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

        const reorderedLayouts = [...activeLayouts];
        const [draggedItem] = reorderedLayouts.splice(draggedIndex, 1);
        if (!draggedItem) return state;
        reorderedLayouts.splice(targetIndex, 0, draggedItem);

        const newLayouts = state.receiptLayouts.map((layout) => {
          if (layout.template_id !== activeTemplateId) return layout;
          const newIndex = reorderedLayouts.findIndex(
            (l) => l.layout_id === layout.layout_id
          );
          return { ...layout, display_order: newIndex + 1 };
        });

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
      const selectedLayout = state.getSelectedLayout();
      if (!selectedLayout) return null;
      return (
        state.receiptComponents.find(
          (c) => c.component_id === selectedLayout.component_id
        ) || null
      );
    },
  })
);