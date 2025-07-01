import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";

// Database-aligned interfaces
export interface ReceiptComponent {
  component_id: string;
  component_type: string;
  name: string;
  default_properties: Record<string, any>;
  created_at?: string;
  updated_at?: string;
}

export interface ReceiptTemplate {
  template_id: string;
  franchise_id: string;
  purpose: string;
  template_name: string;
  created_at?: string;
  updated_at?: string;
}

export interface ReceiptLayout {
  layout_id: string;
  template_id: string;
  component_id: string;
  display_order: number;
  properties: Record<string, any>;
  created_at?: string;
  updated_at?: string;
}

export type TemplateType = "KITCHEN_ORDER" | "CUSTOMER_SALE" | "SUPPLIER_ORDER";

interface ReceiptState {
  // Data
  templates: ReceiptTemplate[];
  components: ReceiptComponent[];
  layouts: ReceiptLayout[];

  // Active selections
  activeTemplateId: string | null;
  selectedTemplateType: TemplateType;

  // Loading states
  isLoadingTemplates: boolean;
  isLoadingComponents: boolean;
  isLoadingLayouts: boolean;

  // Error handling
  error: string | null;

  // Cache timestamp for data freshness
  lastFetched: number | null;
}

const initialState: ReceiptState = {
  templates: [],
  components: [],
  layouts: [],
  activeTemplateId: null,
  selectedTemplateType: "CUSTOMER_SALE",
  isLoadingTemplates: false,
  isLoadingComponents: false,
  isLoadingLayouts: false,
  error: null,
  lastFetched: null,
};

// Async thunks will be handled by the TemplateService
export const fetchTemplatesThunk = createAsyncThunk(
  "receipt/fetchTemplates",
  async (_, { rejectWithValue }) => {
    try {
      const { TemplateService } = await import("../../utils/TemplateService");
      return await TemplateService.fetchAllTemplateData();
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to fetch templates"
      );
    }
  }
);

export const refreshTemplatesThunk = createAsyncThunk(
  "receipt/refreshTemplates",
  async (_, { rejectWithValue }) => {
    try {
      const { TemplateService } = await import("../../utils/TemplateService");
      return await TemplateService.refreshTemplateData();
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Failed to refresh templates"
      );
    }
  }
);

const receiptSlice = createSlice({
  name: "receipt",
  initialState,
  reducers: {
    setActiveTemplate: (state, action: PayloadAction<string>) => {
      state.activeTemplateId = action.payload;
    },
    setSelectedTemplateType: (state, action: PayloadAction<TemplateType>) => {
      state.selectedTemplateType = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    resetReceiptState: (state) => {
      Object.assign(state, initialState);
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch templates
      .addCase(fetchTemplatesThunk.pending, (state) => {
        state.isLoadingTemplates = true;
        state.isLoadingComponents = true;
        state.isLoadingLayouts = true;
        state.error = null;
      })
      .addCase(fetchTemplatesThunk.fulfilled, (state, action) => {
        state.isLoadingTemplates = false;
        state.isLoadingComponents = false;
        state.isLoadingLayouts = false;
        state.templates = action.payload.templates;
        state.components = action.payload.components;
        state.layouts = action.payload.layouts;
        state.lastFetched = Date.now();

        // Auto-select first template if none selected
        if (!state.activeTemplateId && action.payload.templates.length > 0) {
          state.activeTemplateId = action.payload.templates[0].template_id;
        }
      })
      .addCase(fetchTemplatesThunk.rejected, (state, action) => {
        state.isLoadingTemplates = false;
        state.isLoadingComponents = false;
        state.isLoadingLayouts = false;
        state.error = action.payload as string;
      })
      // Refresh templates
      .addCase(refreshTemplatesThunk.pending, (state) => {
        state.error = null;
      })
      .addCase(refreshTemplatesThunk.fulfilled, (state, action) => {
        state.templates = action.payload.templates;
        state.components = action.payload.components;
        state.layouts = action.payload.layouts;
        state.lastFetched = Date.now();
      })
      .addCase(refreshTemplatesThunk.rejected, (state, action) => {
        state.error = action.payload as string;
      });
  },
});

// Selectors
export const selectActiveTemplate = (state: { receipt: ReceiptState }) => {
  if (!state.receipt.activeTemplateId) return null;
  return (
    state.receipt.templates.find(
      (t) => t.template_id === state.receipt.activeTemplateId
    ) || null
  );
};

export const selectActiveLayouts = (state: { receipt: ReceiptState }) => {
  if (!state.receipt.activeTemplateId) return [];
  return state.receipt.layouts
    .filter((l) => l.template_id === state.receipt.activeTemplateId)
    .sort((a, b) => a.display_order - b.display_order);
};

export const selectTemplatesByType = (
  state: { receipt: ReceiptState },
  templateType: TemplateType
) => {
  return state.receipt.templates.filter((t) => t.purpose === templateType);
};

export const selectComponentById = (
  state: { receipt: ReceiptState },
  componentId: string
) => {
  return (
    state.receipt.components.find((c) => c.component_id === componentId) || null
  );
};

export const selectIsDataFresh = (
  state: { receipt: ReceiptState },
  maxAgeMs: number = 5 * 60 * 1000
) => {
  if (!state.receipt.lastFetched) return false;
  return Date.now() - state.receipt.lastFetched < maxAgeMs;
};

export const {
  setActiveTemplate,
  setSelectedTemplateType,
  clearError,
  resetReceiptState,
} = receiptSlice.actions;

export default receiptSlice.reducer;
