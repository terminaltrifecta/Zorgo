"use client";

import { useEffect } from "react";
import { useReceiptBuilderStore } from "@/stores/print-store";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const componentIcons: Record<string, string> = {
  LOGO: "🏢",
  BUSINESS_INFO: "📍",
  DATE_TIME: "📅",
  ORDER_NUMBER: "🔢",
  CUSTOMER_INFO: "👤",
  ITEM_LIST: "📝",
  TOTALS_TABLE: "💰",
  QR_CODE: "📱",
  TEXT: "📝",
  DIVIDER: "➖",
  PAYMENT_METHOD: "💳",
  PROMOTIONAL_MESSAGE: "💬",
};

export function ComponentLibrary() {
  const store = useReceiptBuilderStore();
  const { receiptComponents, addComponentToTemplate, fetchReceiptComponents } =
    store;
  const activeLayouts = store.getActiveLayouts();

  // Fetch components if not already loaded
  useEffect(() => {
    if (receiptComponents.length === 0) {
      fetchReceiptComponents();
    }
  }, [fetchReceiptComponents, receiptComponents.length]);

  const getComponentUsageCount = (componentId: string) => {
    return activeLayouts.filter((layout) => layout.component_id === componentId)
      .length;
  };

  const handleAddComponent = (componentId: string) => {
    console.log("Adding component:", componentId);

    // Find the receipt canvas scroll container and preserve its position
    const canvasContainer = document.querySelector(
      "[data-receipt-canvas]"
    ) as HTMLElement;
    const scrollTop = canvasContainer?.scrollTop || 0;

    addComponentToTemplate(componentId);

    // Restore scroll position after component is added
    setTimeout(() => {
      if (canvasContainer) {
        canvasContainer.scrollTop = scrollTop;
      }
    }, 0);
  };

  // Show loading state if no components
  if (receiptComponents.length === 0) {
    return (
      <div className="h-full overflow-auto p-4">
        <div className="space-y-3">
          {[...Array(8)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-200 rounded-lg" />
                  <div className="flex-1">
                    <div className="h-4 bg-gray-200 rounded mb-2" />
                    <div className="h-3 bg-gray-200 rounded w-2/3" />
                  </div>
                  <div className="w-12 h-6 bg-gray-200 rounded" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto p-4">
      <div className="space-y-3">
        {receiptComponents.map((component) => {
          const usageCount = getComponentUsageCount(component.component_id);
          const isUsed = usageCount > 0;

          return (
            <Card
              key={component.component_id}
              className="cursor-pointer hover:shadow-md transition-all duration-200 border-gray-200 hover:border-[#6636bf] hover:bg-purple-50/50"
            >
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-[#6636bf]/10 to-violet-100 rounded-lg flex items-center justify-center">
                    <span className="text-xl">
                      {componentIcons[component.component_type] || "📄"}
                    </span>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium text-sm text-[#1e1e1e]">
                      {component.name}
                    </h3>
                    <p className="text-xs text-[#737272]">
                      {component.component_type}
                    </p>
                    {isUsed && (
                      <p className="text-xs text-green-600 font-medium">
                        Used {usageCount} time(s)
                      </p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleAddComponent(component.component_id)}
                    className="text-xs bg-[#6636bf] hover:bg-[#5528a0] text-white shadow-sm"
                  >
                    Add
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
