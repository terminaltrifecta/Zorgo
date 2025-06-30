import { create } from "zustand";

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

interface ReceiptBuilderStore {
  // Data tables
  receiptComponents: ReceiptComponent[];
  receiptTemplates: ReceiptTemplate[];
  receiptLayouts: ReceiptLayout[];

  // UI State
  activeTemplateId: string;
  selectedLayoutId: string | null;

  // Actions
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

// Mock Data matching exact database structure
const mockReceiptComponents: ReceiptComponent[] = [
  {
    component_id: "comp_logo",
    component_type: "LOGO",
    name: "Logo",
    default_properties: {
      src: "/placeholder.svg?height=60&width=120",
      alt: "Business Logo",
      width: 120,
      height: 60,
    },
  },
  {
    component_id: "comp_business_info",
    component_type: "BUSINESS_INFO",
    name: "Business Info",
    default_properties: {
      businessName: "Your Restaurant Name",
      address: "123 Main Street",
      city: "Your City, State 12345",
      phone: "(555) 123-4567",
    },
  },
  {
    component_id: "comp_date_time",
    component_type: "DATE_TIME",
    name: "Date & Time",
    default_properties: {
      showDate: true,
      showTime: true,
      format: "MM/DD/YYYY hh:mm A",
    },
  },
  {
    component_id: "comp_item_list",
    component_type: "ITEM_LIST",
    name: "Item List",
    default_properties: {
      showQuantity: true,
      showPrice: true,
      showDescription: true,
      showItemCode: false,
    },
  },
  {
    component_id: "comp_total",
    component_type: "TOTAL",
    name: "Total",
    default_properties: {
      showSubtotal: true,
      showTax: true,
      showTotal: true,
      currency: "$",
      showDiscount: false,
    },
  },
  {
    component_id: "comp_qr_code",
    component_type: "QR_CODE",
    name: "QR Code",
    default_properties: {
      url: "https://example.com",
      size: 100,
      label: "Scan for more info",
      showLabel: true,
    },
  },
  {
    component_id: "comp_footer",
    component_type: "TEXT",
    name: "Text Block",
    default_properties: {
      text: "Thank you for your business!",
      fontSize: 14,
      alignment: "center",
      fontWeight: "normal",
    },
  },
];

const mockReceiptTemplates: ReceiptTemplate[] = [
  {
    template_id: "tmpl_customer_001",
    franchise_id: "franchise_001",
    purpose: "CUSTOMER_SALE",
    template_name: "Standard Customer Receipt",
  },
  {
    template_id: "tmpl_kitchen_001",
    franchise_id: "franchise_001",
    purpose: "KITCHEN_ORDER",
    template_name: "Kitchen Order Ticket",
  },
];

const mockReceiptLayouts: ReceiptLayout[] = [
  // Customer Receipt Layout
  {
    layout_id: "layout_001",
    template_id: "tmpl_customer_001",
    component_id: "comp_logo",
    display_order: 1,
    properties: {},
  },
  {
    layout_id: "layout_002",
    template_id: "tmpl_customer_001",
    component_id: "comp_business_info",
    display_order: 2,
    properties: {},
  },
  {
    layout_id: "layout_003",
    template_id: "tmpl_customer_001",
    component_id: "comp_date_time",
    display_order: 3,
    properties: {},
  },
  {
    layout_id: "layout_004",
    template_id: "tmpl_customer_001",
    component_id: "comp_item_list",
    display_order: 4,
    properties: {},
  },
  {
    layout_id: "layout_005",
    template_id: "tmpl_customer_001",
    component_id: "comp_total",
    display_order: 5,
    properties: {},
  },
  {
    layout_id: "layout_006",
    template_id: "tmpl_customer_001",
    component_id: "comp_qr_code",
    display_order: 6,
    properties: {
      url: "https://customer-feedback.com",
      label: "Rate your experience",
    },
  },
  {
    layout_id: "layout_007",
    template_id: "tmpl_customer_001",
    component_id: "comp_footer",
    display_order: 7,
    properties: {},
  },

  // Kitchen Order Layout
  {
    layout_id: "layout_008",
    template_id: "tmpl_kitchen_001",
    component_id: "comp_business_info",
    display_order: 1,
    properties: {},
  },
  {
    layout_id: "layout_009",
    template_id: "tmpl_kitchen_001",
    component_id: "comp_date_time",
    display_order: 2,
    properties: {},
  },
  {
    layout_id: "layout_010",
    template_id: "tmpl_kitchen_001",
    component_id: "comp_item_list",
    display_order: 3,
    properties: { showPrice: false, showDescription: false },
  },
  {
    layout_id: "layout_011",
    template_id: "tmpl_kitchen_001",
    component_id: "comp_footer",
    display_order: 4,
    properties: { text: "Kitchen Order - Please prepare", fontWeight: "bold" },
  },
];

export const useReceiptBuilderStore = create<ReceiptBuilderStore>(
  (set, get) => ({
    // Initial data
    receiptComponents: mockReceiptComponents,
    receiptTemplates: mockReceiptTemplates,
    receiptLayouts: mockReceiptLayouts,

    // Initial UI state
    activeTemplateId: "tmpl_customer_001",
    selectedLayoutId: null,

    // Actions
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
