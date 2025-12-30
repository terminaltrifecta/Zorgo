"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useReceiptBuilderStore } from "@/stores/print-store";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { RotateCcw, Settings2 } from "lucide-react";

// Icons mapping (matching component-library.tsx)
const componentIcons: Record<string, string> = {
  LOGO: "🖼️",
  BUSINESS_INFO: "🏪",
  DATE_TIME: "📅",
  ORDER_NUMBER: "🔢",
  CUSTOMER_INFO: "👤",
  ITEM_LIST: "📋",
  TOTALS_TABLE: "💰",
  QR_CODE: "📱",
  TEXT: "✍️",
  DIVIDER: "➖",
  PAYMENT_METHOD: "💳",
  PROMOTIONAL_MESSAGE: "🎁",
};

export function PropertiesInspector() {
  const store = useReceiptBuilderStore();
  const { updateLayoutProperties } = store;
  const selectedLayout = store.getSelectedLayout();
  const selectedComponent = store.getSelectedComponent();

  const [localProperties, setLocalProperties] = useState<Record<string, any>>({});

  const mergedProperties = useMemo(() => {
    if (!selectedLayout || !selectedComponent) return {};
    return {
      ...selectedComponent.default_properties,
      ...selectedLayout.properties,
    };
  }, [selectedLayout?.layout_id, selectedComponent?.component_id, selectedLayout?.properties]);

  useEffect(() => {
    if (selectedLayout && selectedComponent) {
      setLocalProperties(mergedProperties);
    }
  }, [selectedLayout?.layout_id, selectedComponent?.component_id, mergedProperties]);

  const handlePropertyChange = useCallback(
    (key: string, value: any) => {
      setLocalProperties((prev) => {
        if (prev[key] === value) return prev;
        return { ...prev, [key]: value };
      });

      if (selectedLayout) {
        const newProperties = { ...selectedLayout.properties, [key]: value };
        updateLayoutProperties(selectedLayout.layout_id, newProperties);
      }
    },
    [selectedLayout, updateLayoutProperties]
  );

  const resetProperty = useCallback(
    (key: string) => {
      if (!selectedComponent || !selectedLayout) return;
      const defaultValue = selectedComponent.default_properties[key];
      setLocalProperties((prev) => ({ ...prev, [key]: defaultValue }));
      const newProperties = { ...selectedLayout.properties };
      delete newProperties[key];
      updateLayoutProperties(selectedLayout.layout_id, newProperties);
    },
    [selectedComponent, selectedLayout, updateLayoutProperties]
  );

  const isCustomized = useCallback(
    (key: string) => (selectedLayout ? key in selectedLayout.properties : false),
    [selectedLayout?.properties]
  );

  if (!selectedLayout || !selectedComponent) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center animate-in fade-in duration-500">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-[2rem] bg-light text-zirple-200">
          <Settings2 className="h-10 w-10 opacity-20" />
        </div>
        <h3 className="text-lg font-black text-night">No Selection</h3>
        <p className="text-sm font-medium text-muted-foreground mt-2 max-w-[180px]">
          Select an item on the canvas to adjust its properties.
        </p>
      </div>
    );
  }

  const renderPropertyEditor = (key: string, value: any, defaultValue: any) => {
    const customized = isCustomized(key);
    const label = key.replace(/([A-Z])/g, " $1").trim();

    // Use a simpler key if possible or ensure it doesn't change on re-renders unnecessarily
    // The key here is just the property name, which is stable.
    return (
      <div key={key} className="group/item space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
            {label}
          </Label>
          {customized && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => resetProperty(key)}
              className="h-6 w-6 rounded-lg p-0 text-zirple-200 hover:bg-zirple-100/10"
            >
              <RotateCcw className="h-3 w-3" />
            </Button>
          )}
        </div>

        {typeof value === "boolean" ? (
          <div className="flex items-center gap-3 rounded-xl bg-light/50 p-3 transition-colors hover:bg-light">
            <Switch
              checked={value}
              onCheckedChange={(checked) => handlePropertyChange(key, checked)}
              className="data-[state=checked]:bg-zirple-200"
            />
            <span className="text-sm font-bold text-night">
              {value ? "Enabled" : "Disabled"}
            </span>
          </div>
        ) : key === "alignment" ? (
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-light/50 p-1">
            {["left", "center", "right"].map((align) => (
              <button
                key={align}
                onClick={() => handlePropertyChange(key, align)}
                className={`rounded-lg py-2 text-xs font-black uppercase tracking-widest transition-all ${
                  value === align
                    ? "bg-white text-zirple-200 shadow-sm"
                    : "text-muted-foreground/50 hover:text-night"
                }`}
              >
                {align}
              </button>
            ))}
          </div>
        ) : (
          <div className="relative">
            {key === "text" || (typeof value === "string" && value.length > 50) ? (
              <Textarea
                value={value}
                onChange={(e) => handlePropertyChange(key, e.target.value)}
                className="min-h-[100px] rounded-xl border-none bg-light/50 px-4 py-3 font-bold text-night ring-zirple-200 focus-visible:ring-2"
              />
            ) : (
              <Input
                type={typeof value === "number" ? "number" : "text"}
                value={value}
                onChange={(e) => handlePropertyChange(key, typeof value === "number" ? Number(e.target.value) : e.target.value)}
                className="h-12 rounded-xl border-none bg-light/50 px-4 font-bold text-night ring-zirple-200 focus-visible:ring-2"
              />
            )}
            {customized && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex h-2 w-2 rounded-full bg-zirple-200" />
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-light transition-colors group-hover:bg-zirple-100/10">
                <span className="text-2xl">{componentIcons[selectedComponent.component_type] || "📄"}</span>
            </div>
            <div>
              <h3 className="font-black text-night leading-none">{selectedComponent.name}</h3>
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground opacity-60">
                {selectedComponent.component_type}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          {Object.entries(localProperties).map(([key, value]) =>
            renderPropertyEditor(key, value, selectedComponent.default_properties[key])
          )}
        </div>
      </div>

      {Object.keys(selectedLayout.properties).length > 0 && (
        <div className="p-6 border-t border-gray-50 bg-light/20">
          <Button
            variant="outline"
            onClick={() => updateLayoutProperties(selectedLayout.layout_id, {})}
            className="w-full h-12 rounded-xl border-dashed border-gray-200 font-bold text-muted-foreground hover:border-red-200 hover:bg-red-50 hover:text-red-500"
          >
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset to Defaults
          </Button>
        </div>
      )}
    </div>
  );
}