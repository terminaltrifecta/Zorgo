// store/receiptStore.ts
import { create } from "zustand";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export interface ReceiptSettings {
  id?: string;
  franchise_id: string;
  show_logo: boolean;
  header_font_size: number;
  thank_you_text: string | null;
  footer_promotional_text: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ReceiptTemplate {
  id: number;
  name: string;
  description: string;
  preview: string;
  preset_key: string;
}

interface ReceiptStore {
  // State
  settings: ReceiptSettings | null;
  selectedTemplate: number | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  setSelectedTemplate: (templateId: number | null) => void;
  loadSettings: (franchiseId: string) => Promise<void>;
  saveSettings: (
    franchiseId: string,
    settings: Partial<ReceiptSettings>
  ) => Promise<void>;
  applyPreset: (franchiseId: string, presetName: string) => Promise<void>;
  clearError: () => void;
}

export const useReceiptStore = create<ReceiptStore>((set, get) => ({
  // Initial state
  settings: null,
  selectedTemplate: null,
  isLoading: false,
  error: null,

  // Actions
  setSelectedTemplate: (templateId) => {
    set({ selectedTemplate: templateId });
  },

  loadSettings: async (franchiseId: string) => {
    set({ isLoading: true, error: null });

    try {
      const { data, error } = await supabase
        .from("receipt_settings")
        .select("*")
        .eq("franchise_id", franchiseId)
        .single();

      if (error && error.code !== "PGRST116") {
        // PGRST116 = no rows returned
        throw error;
      }

      set({ settings: data || null, isLoading: false });
    } catch (error: any) {
      set({
        error: error.message || "Failed to load receipt settings",
        isLoading: false,
      });
    }
  },

  saveSettings: async (
    franchiseId: string,
    newSettings: Partial<ReceiptSettings>
  ) => {
    set({ isLoading: true, error: null });

    try {
      const settingsToSave = {
        franchise_id: franchiseId,
        ...newSettings,
      };

      const { data, error } = await supabase
        .from("receipt_settings")
        .upsert(settingsToSave, {
          onConflict: "franchise_id",
          ignoreDuplicates: false,
        })
        .select()
        .single();

      if (error) throw error;

      set({ settings: data, isLoading: false });
    } catch (error: any) {
      set({
        error: error.message || "Failed to save receipt settings",
        isLoading: false,
      });
    }
  },

  applyPreset: async (franchiseId: string, presetName: string) => {
    set({ isLoading: true, error: null });

    try {
      const { data, error } = await supabase.rpc("apply_receipt_preset", {
        p_franchise_id: franchiseId,
        p_preset_name: presetName,
      });

      if (error) throw error;

      if (data.success) {
        set({ settings: data.settings, isLoading: false });
      } else {
        throw new Error(data.error || "Failed to apply preset");
      }
    } catch (error: any) {
      set({
        error: error.message || "Failed to apply preset",
        isLoading: false,
      });
    }
  },

  clearError: () => {
    set({ error: null });
  },
}));

export const receiptTemplates: ReceiptTemplate[] = [
  {
    id: 1,
    name: "Friendly Receipt",
    description: "Perfect for mobile transactions",
    preview: "mobile-preview",
    preset_key: "friendly_casual",
  },
  {
    id: 2,
    name: "Classic Print",
    description: "Traditional receipt format",
    preview: "classic-preview",
    preset_key: "classic_professional",
  },
  {
    id: 3,
    name: "Detailed Invoice",
    description: "Comprehensive transaction details",
    preview: "detailed-preview",
    preset_key: "modern_minimalist",
  },
];
