"use client";

import { useReceiptBuilderStore } from "@/stores/print-store";
import { ReceiptComponent } from "./receipt-components";
import { Button } from "@/components/ui/button";
import { Trash2, GripVertical, FileText } from "lucide-react";
import { useRef, useState } from "react";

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

  const handleSelectComponent = (layoutId: string) => {
    setSelectedLayout(layoutId);
  };

  const handleDeleteComponent = (e: React.MouseEvent, layoutId: string) => {
    e.stopPropagation();
    removeComponentFromTemplate(layoutId);
  };

  const handleDragStart = (e: React.DragEvent, layoutId: string) => {
    setDraggedItem(layoutId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverItem(null);
  };

  const handleDragOver = (e: React.DragEvent, layoutId: string) => {
    e.preventDefault();
    setDragOverItem(layoutId);
  };

  const handleDrop = (e: React.DragEvent, targetLayoutId: string) => {
    e.preventDefault();
    if (draggedItem && draggedItem !== targetLayoutId) {
      reorderComponentsInTemplate(draggedItem, targetLayoutId);
    }
    setDraggedItem(null);
    setDragOverItem(null);
  };

  return (
    <div className="mx-auto w-full max-w-lg">
      <div className="relative bg-white shadow-2xl rounded-[2rem] border-8 border-light overflow-hidden transition-all duration-500">
        {/* Decorative receipt top edge */}
        <div className="h-6 w-full bg-[radial-gradient(circle,transparent_8px,#fff_8px)] bg-[length:16px_16px] bg-repeat-x rotate-180 -mb-1 opacity-20" />
        
        <div
          ref={scrollContainerRef}
          data-receipt-canvas
          className="p-8 space-y-4 min-h-[700px] max-h-[800px] overflow-y-auto custom-scrollbar bg-white"
        >
          {activeLayouts.map((layout) => {
            const component = receiptComponents.find(
              (c) => c.component_id === layout.component_id
            );
            if (!component) return null;

            const isSelected = selectedLayoutId === layout.layout_id;
            const isDraggedOver = dragOverItem === layout.layout_id;
            const isDragging = draggedItem === layout.layout_id;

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
                onDrop={(e) => handleDrop(e, layout.layout_id)}
                className={`group relative rounded-2xl p-4 transition-all duration-300 ${
                  isSelected
                    ? "bg-zirple-100/5 ring-2 ring-zirple-200 shadow-lg shadow-zirple-200/10"
                    : "hover:bg-light"
                } ${isDraggedOver ? "border-t-4 border-zirple-200" : ""} ${
                  isDragging ? "opacity-20 scale-95" : ""
                } cursor-pointer active:scale-[0.99]`}
                onClick={() => handleSelectComponent(layout.layout_id)}
              >
                {/* Floating controls */}
                <div
                  className={`absolute -right-2 -top-2 z-10 flex gap-1 transition-all duration-300 ${
                    isSelected ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100"
                  }`}
                >
                  <div className="flex items-center gap-1 rounded-xl bg-white p-1 shadow-xl ring-1 ring-black/5">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 cursor-grab rounded-lg p-0 text-muted-foreground hover:bg-light active:cursor-grabbing"
                    >
                      <GripVertical className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 rounded-lg p-0 text-red-400 hover:bg-red-50 hover:text-red-500"
                      onClick={(e) => handleDeleteComponent(e, layout.layout_id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="pointer-events-none overflow-hidden rounded-lg bg-white/50">
                  <ReceiptComponent
                    type={component.component_type}
                    props={mergedProps}
                  />
                </div>
              </div>
            );
          })}

          {activeLayouts.length === 0 && (
            <div className="flex flex-col items-center justify-center py-32 text-center animate-in fade-in duration-500">
              <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-[2.5rem] bg-light text-zirple-200 shadow-inner">
                <FileText className="h-10 w-10 opacity-30" />
              </div>
              <h3 className="text-xl font-black text-night">Blank Canvas</h3>
              <p className="max-w-[200px] text-sm font-medium text-muted-foreground mt-2">
                Add elements from the library to start building.
              </p>
            </div>
          )}
        </div>

        {/* Decorative receipt bottom edge */}
        <div className="h-6 w-full bg-[radial-gradient(circle,transparent_8px,#fff_8px)] bg-[length:16px_16px] bg-repeat-x -mt-1 opacity-20" />
        
        {/* Paper texture overlay */}
        <div className="pointer-events-none absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/p6.png')] opacity-[0.03]" />
      </div>
    </div>
  );
}
