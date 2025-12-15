"use client";

import { useReceiptBuilderStore } from "@/stores/print-store";
import { ReceiptComponent } from "./receipt-components";
import { Button } from "@/components/ui/button";
import { Trash2, GripVertical } from "lucide-react";
import { useRef, useEffect, useState } from "react";

export function ReceiptCanvas() {
  const store = useReceiptBuilderStore();
  const {
    receiptComponents,
    selectedLayoutId,
    setSelectedLayout,
    removeComponentFromTemplate,
    reorderComponentsInTemplate,
  } = store;
  const activeLayouts = store.getActiveLayouts();

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [draggedItem, setDraggedItem] = useState<string | null>(null);
  const [dragOverItem, setDragOverItem] = useState<string | null>(null);

  // Scroll preservation
  const preserveScrollPosition = () => {
    return scrollContainerRef.current?.scrollTop || 0;
  };

  const restoreScrollPosition = (scrollTop: number) => {
    setTimeout(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = scrollTop;
      }
    }, 0);
  };

  const handleSelectComponent = (layoutId: string) => {
    console.log("Selecting component:", layoutId);
    setSelectedLayout(layoutId);
  };

  const handleDeleteComponent = (e: React.MouseEvent, layoutId: string) => {
    e.stopPropagation();
    console.log("Deleting component:", layoutId);
    const scrollTop = preserveScrollPosition();
    removeComponentFromTemplate(layoutId);
    restoreScrollPosition(scrollTop);
  };

  // Drag and Drop handlers
  const handleDragStart = (e: React.DragEvent, layoutId: string) => {
    console.log("Drag start:", layoutId);
    setDraggedItem(layoutId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/html", layoutId);

    // Add visual feedback
    (e.currentTarget as HTMLElement).style.opacity = "0.5";
  };

  const handleDragEnd = (e: React.DragEvent) => {
    console.log("Drag end");
    setDraggedItem(null);
    setDragOverItem(null);
    (e.currentTarget as HTMLElement).style.opacity = "1";
  };

  const handleDragOver = (e: React.DragEvent, layoutId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverItem(layoutId);
  };

  const handleDragLeave = () => {
    setDragOverItem(null);
  };

  const handleDrop = (e: React.DragEvent, targetLayoutId: string) => {
    e.preventDefault();
    const draggedLayoutId = draggedItem;

    if (!draggedLayoutId || draggedLayoutId === targetLayoutId) {
      setDragOverItem(null);
      return;
    }

    console.log("Dropping", draggedLayoutId, "onto", targetLayoutId);

    const scrollTop = preserveScrollPosition();
    reorderComponentsInTemplate(draggedLayoutId, targetLayoutId);
    restoreScrollPosition(scrollTop);

    setDraggedItem(null);
    setDragOverItem(null);
  };

  return (
    <div className="max-w-md mx-auto">
      <div className="bg-white shadow-2xl rounded-xl overflow-hidden border border-gray-200">
        {/* Receipt Paper */}
        <div
          ref={scrollContainerRef}
          data-receipt-canvas
          className="p-6 space-y-4 min-h-[600px] max-h-[600px] bg-white overflow-y-auto"
        >
          {activeLayouts.map((layout) => {
            const component = receiptComponents.find(
              (c) => c.component_id === layout.component_id
            );
            if (!component) return null;

            const isSelected = selectedLayoutId === layout.layout_id;
            const isDraggedOver = dragOverItem === layout.layout_id;
            const isDragging = draggedItem === layout.layout_id;

            // Merge default properties with custom properties
            const mergedProps = {
              ...component.default_properties,
              ...layout.properties,
            };

            return (
              <div
                key={layout.layout_id}
                draggable
                onDragStart={(e) => handleDragStart(e, layout.layout_id)}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => handleDragOver(e, layout.layout_id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, layout.layout_id)}
                className={`cursor-pointer transition-all duration-200 rounded-lg p-3 relative group ${
                  isSelected
                    ? "ring-2 ring-[#6636bf] ring-offset-2 bg-gradient-to-r from-purple-50 to-violet-50 shadow-sm"
                    : "hover:bg-gray-50 hover:shadow-sm"
                } ${isDraggedOver ? "border-t-4 border-[#6636bf]" : ""} ${
                  isDragging ? "opacity-50" : ""
                } bg-[rgb(243,243,243)]`}
                onClick={() => handleSelectComponent(layout.layout_id)}
              >
                {/* Component controls - shows on hover or when selected */}
                <div
                  className={`absolute -top-2 -right-2 flex gap-1 transition-opacity ${
                    isSelected
                      ? "opacity-100"
                      : "opacity-0 group-hover:opacity-100"
                  }`}
                >
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-6 h-6 p-0 bg-white border-gray-300 hover:bg-gray-50 cursor-grab active:cursor-grabbing"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                    }}
                  >
                    <GripVertical className="w-3 h-3" />
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    className="w-6 h-6 p-0"
                    onClick={(e) => handleDeleteComponent(e, layout.layout_id)}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>

                {/* Component order indicator 

                I'm ngl i dont think they need to see the count

                <div className="absolute -left-4 top-3 w-5 h-6 bg-[#6636bf] text-white text-xs rounded-full flex items-center justify-center font-bold">
                  {layout.display_order}
                </div>*/}

                {/* Component status indicator */}
                {/* Object.keys(layout.properties).length > 0 && (
                  <div
                    className="absolute -left-2 top-8 w-3 h-3 bg-orange-500 rounded-full"
                    title="Customized"
                  />
                ) */}

                <ReceiptComponent
                  type={component.component_type}
                  props={mergedProps}
                />
              </div>
            );
          })}

          {activeLayouts.length === 0 && (
            <div className="text-center text-gray-400 py-20">
              <div className="w-16 h-16 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">📄</span>
              </div>
              <p className="text-lg font-medium">No components added yet</p>
              <p className="text-sm">
                Add components from the library to get started
              </p>
            </div>
          )}
        </div>

        {/* Template info footer */}
        <div className="px-6 py-3 bg-gray-50 border-t border-gray-200">
          <div className="flex justify-between items-center text-xs text-gray-600">
            <span>{activeLayouts.length} components</span>
            <span>
              {
                activeLayouts.filter(
                  (l) => Object.keys(l.properties).length > 0
                ).length
              }{" "}
              customized
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
