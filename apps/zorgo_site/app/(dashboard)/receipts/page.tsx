"use client";

import { useState, useEffect } from "react";
import { useReceiptBuilderStore } from "@/stores/print-store";
import { ComponentLibrary } from "@/app/(dashboard)/receipts/receipt-builder/component-library";
import { ReceiptCanvas } from "@/app/(dashboard)/receipts/receipt-builder/receipt-canvas";
import { PropertiesInspector } from "@/app/(dashboard)/receipts/receipt-builder/properties-inspector";
import { TemplateManager } from "@/app/(dashboard)/receipts/receipt-builder/template-manager";
import { Button } from "@/components/ui/button";
import { Eye, Settings } from "lucide-react";

export default function ReceiptBuilder() {
  const store = useReceiptBuilderStore();
  const activeTemplate = store.getActiveTemplate();
  const {
    mode,
    setMode,
    fetchReceiptComponents,
    fetchReceiptTemplates,
    fetchReceiptLayouts,
    isLoadingComponents,
    isLoadingTemplates,
  } = store;

  // Fetch data on component mount
  useEffect(() => {
    const loadData = async () => {
      await Promise.all([
        fetchReceiptComponents(),
        fetchReceiptTemplates(),
        fetchReceiptLayouts(),
      ]);
    };

    loadData();
  }, [fetchReceiptComponents, fetchReceiptTemplates, fetchReceiptLayouts]);

  // Loading state
  if (isLoadingComponents || isLoadingTemplates) {
    return (
      <div className="flex-1 bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-br from-[#6636bf] to-violet-600 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
            <span className="text-white font-bold text-lg">Z</span>
          </div>
          <p className="text-lg font-medium text-[#1e1e1e]">
            Loading Receipt Builder...
          </p>
          <p className="text-sm text-[#737272]">
            Fetching components and templates
          </p>
        </div>
      </div>
    );
  }

  const SimpleMode = () => (
    <div className="p-6">
      <div className="max-w-2xl mx-auto">
        <ReceiptCanvas />
      </div>
    </div>
  );

  const AdvancedMode = () => (
    <div className="flex-1 flex overflow-hidden h-[600px]">
      {/* Left Panel - Component Library */}
      <div className="w-80 bg-white border-r border-gray-200 flex flex-col shadow-sm h-full">
        <div className="p-4 border-b border-gray-100 bg-gray-50 flex-shrink-0">
          <h2 className="text-lg font-semibold text-[#1e1e1e]">
            Component Library
          </h2>
          <p className="text-sm text-[#737272]">
            Click to add components to your receipt
          </p>
        </div>
        <div className="flex-1 overflow-hidden">
          <ComponentLibrary />
        </div>
      </div>

      {/* Center Panel - Canvas */}
      <div className="flex-1 bg-gray-50 p-6 overflow-auto h-full">
        <ReceiptCanvas />
      </div>

      {/* Right Panel - Properties Inspector */}
      <div className="w-80 bg-white border-l border-gray-200 flex flex-col shadow-sm h-full">
        <div className="p-4 border-b border-gray-100 bg-gray-50 flex-shrink-0">
          <h2 className="text-lg font-semibold text-[#1e1e1e]">
            Properties Inspector
          </h2>
          <p className="text-sm text-[#737272]">
            Edit selected component properties
          </p>
        </div>
        <div className="flex-1 overflow-hidden">
          <PropertiesInspector />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex-1 bg-gray-50 overflow-hidden">
      {/* Main Header - Simplified */}
      <div className="bg-white pt-16 pb-6 px-6 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-[#6636bf] to-violet-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">Z</span>
              </div>
              <h1 className="text-2xl font-bold text-[#1e1e1e]">
                Receipt Builder
              </h1>
            </div>
          </div>

          {/* Template Manager and Mode Switcher */}
          <div className="flex items-center gap-4">
            <TemplateManager />

            {/* Mode Toggle Button */}
            <Button
              onClick={() => setMode(mode === "simple" ? "advanced" : "simple")}
              variant="outline"
              size="sm"
              className="border-[#6636bf] text-[#6636bf] hover:bg-purple-50"
            >
              {mode === "simple" ? (
                <>
                  <Settings className="w-4 h-4 mr-2" aria-hidden="true" />
                  Advanced Mode
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4 mr-2" aria-hidden="true" />
                  Simple Mode
                </>
              )}
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-[#737272] text-base">
            Design and customize your receipt templates with drag-and-drop
            simplicity
          </p>

          {activeTemplate && (
            <div className="text-sm text-[#737272]">
              Editing:{" "}
              <span className="font-medium text-[#1e1e1e]">
                {activeTemplate.template_name}
              </span>{" "}
              ({activeTemplate.purpose})
            </div>
          )}
        </div>
      </div>

      {/* Content based on mode */}
      <div className="flex-1 overflow-hidden">
        {mode === "simple" ? <SimpleMode /> : <AdvancedMode />}
      </div>
    </div>
  );
}
