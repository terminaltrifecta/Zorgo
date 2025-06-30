"use client";

import { useState } from "react";
import { useReceiptBuilderStore } from "@/stores/print-store";
import { ComponentLibrary } from "@/app/(dashboard)/receipts/receipt-builder/component-library";
import { ReceiptCanvas } from "@/app/(dashboard)/receipts/receipt-builder/receipt-canvas";
import { PropertiesInspector } from "@/app/(dashboard)/receipts/receipt-builder/properties-inspector";
import { TemplateSelector } from "@/app/(dashboard)/receipts/receipt-builder/template-selector";
import { Button } from "@/components/ui/button";
import { Eye, Settings, Save } from "lucide-react";

export default function ReceiptBuilder() {
  const store = useReceiptBuilderStore();
  const activeTemplate = store.getActiveTemplate();
  const [mode, setMode] = useState<"simple" | "advanced">("simple");

  const SimpleMode = () => (
    <div className="p-6">
      <h2 className="text-lg font-semibold text-[#1e1e1e] mb-4">
        Choose Receipt Template
      </h2>
      <div className="flex justify-center mb-6">
        <TemplateSelector />
      </div>
      <div className="max-w-2xl mx-auto">
        <ReceiptCanvas />
      </div>
      <div className="flex justify-center mt-6 space-x-3">
        <Button className="bg-[#6636bf] hover:bg-[#5528a0]">
          <Save className="w-4 h-4 mr-2" />
          Save Template
        </Button>
      </div>
    </div>
  );

  const AdvancedMode = () => (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-[#6636bf] to-violet-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">Z</span>
            </div>
            <h1 className="text-2xl font-bold text-[#1e1e1e]">
              Receipt Builder
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <TemplateSelector />
          </div>
        </div>
        <p className="text-sm text-[#737272] mt-1 ml-11">
          Pro Mode - Editing: {activeTemplate?.template_name} (
          {activeTemplate?.purpose})
        </p>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Component Library */}
        <div className="w-80 bg-white border-r border-gray-200 flex flex-col shadow-sm">
          <div className="p-4 border-b border-gray-100 bg-gray-50">
            <h2 className="text-lg font-semibold text-[#1e1e1e]">
              Component Library
            </h2>
            <p className="text-sm text-[#737272]">
              Click to add components to your receipt
            </p>
          </div>
          <ComponentLibrary />
        </div>

        {/* Center Panel - Canvas */}
        <div className="flex-1 bg-gray-50 p-6 overflow-auto">
          <ReceiptCanvas />
        </div>

        {/* Right Panel - Properties Inspector */}
        <div className="w-80 bg-white border-l border-gray-200 flex flex-col shadow-sm">
          <div className="p-4 border-b border-gray-100 bg-gray-50">
            <h2 className="text-lg font-semibold text-[#1e1e1e]">
              Properties Inspector
            </h2>
            <p className="text-sm text-[#737272]">
              Edit selected component properties
            </p>
          </div>
          <PropertiesInspector />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex-1 bg-gray-50 overflow-hidden">
      {/* Main Header - Always visible */}
      <div className="bg-white pt-16 pb-6 px-6 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-2xl font-bold text-[#1e1e1e]">Receipt Builder</h1>

          {/* Mode Switcher - Always visible */}
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setMode("simple")}
              variant={mode === "simple" ? "default" : "outline"}
              size="sm"
              className={
                mode === "simple"
                  ? "bg-[#6636bf] hover:bg-[#5528a0] text-white"
                  : "border-[#6636bf] text-[#6636bf] hover:bg-purple-50"
              }
            >
              <Eye className="w-4 h-4 mr-2" />
              Simple Mode
            </Button>
            <Button
              onClick={() => setMode("advanced")}
              variant={mode === "advanced" ? "default" : "outline"}
              size="sm"
              className={
                mode === "advanced"
                  ? "bg-[#6636bf] hover:bg-[#5528a0] text-white"
                  : "border-[#6636bf] text-[#6636bf] hover:bg-purple-50"
              }
            >
              <Settings className="w-4 h-4 mr-2" />
              Advanced Mode
            </Button>
          </div>
        </div>
        <p className="text-[#737272] text-base">
          Design and customize your receipt templates with drag-and-drop
          simplicity
        </p>
      </div>

      {mode === "simple" ? <SimpleMode /> : <AdvancedMode />}
    </div>
  );
}
