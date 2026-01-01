"use client";

import { useEffect } from "react";
import { useReceiptBuilderStore } from "@/stores/print-store";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus } from "lucide-react";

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

export function ComponentLibrary() {
  const store = useReceiptBuilderStore();
  const { receiptComponents, addComponentToTemplate, fetchReceiptComponents } = store;
  const activeLayouts = store.getActiveLayouts();

  useEffect(() => {
    if (receiptComponents.length === 0) {
      fetchReceiptComponents();
    }
  }, [fetchReceiptComponents, receiptComponents.length]);

  const getComponentUsageCount = (componentId: string) => {
    return activeLayouts.filter((layout) => layout.component_id === componentId).length;
  };

  const handleAddComponent = (componentId: string) => {
    const canvasContainer = document.querySelector("[data-receipt-canvas]") as HTMLElement;
    const scrollTop = canvasContainer?.scrollTop || 0;
    addComponentToTemplate(componentId);
    setTimeout(() => {
      if (canvasContainer) canvasContainer.scrollTop = scrollTop;
    }, 0);
  };

  if (receiptComponents.length === 0) {
    return (
      <div className="p-6 space-y-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-24 w-full animate-pulse rounded-2xl bg-gray-50" />
        ))}
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      {receiptComponents.map((component) => {
        const usageCount = getComponentUsageCount(component.component_id);
        const isUsed = usageCount > 0;

        return (
          <Card
            key={component.component_id}
            className="group relative overflow-hidden rounded-2xl border-none bg-white shadow-sm transition-all hover:-translate-y-1 hover:shadow-md active:scale-[0.98]"
          >
            <CardContent className="p-4">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-light transition-colors group-hover:bg-zirple-100/10">
                  <span className="text-2xl">{componentIcons[component.component_type] || "📄"}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-night truncate">{component.name}</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/60">
                      {component.component_type}
                    </span>
                    {isUsed && (
                      <span className="flex h-4 items-center rounded-full bg-green-50 px-1.5 text-[10px] font-bold text-green-600">
                        x{usageCount}
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleAddComponent(component.component_id)}
                  className="h-10 w-10 rounded-xl p-0 text-zirple-200 hover:bg-zirple-200 hover:text-white"
                >
                  <Plus className="h-5 w-5" />
                </Button>
              </div>
            </CardContent>
            {/* Hover highlight line */}
            <div className="absolute bottom-0 left-0 h-1 w-0 bg-zirple-200 transition-all group-hover:w-full" />
          </Card>
        );
      })}
    </div>
  );
}
