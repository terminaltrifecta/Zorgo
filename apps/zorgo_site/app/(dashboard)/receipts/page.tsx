"use client";

import { useEffect } from "react";
import { useReceiptBuilderStore } from "@/stores/print-store";
import { ComponentLibrary } from "@/app/(dashboard)/receipts/components/component-library";
import { ReceiptCanvas } from "@/app/(dashboard)/receipts/components/receipt-canvas";
import { PropertiesInspector } from "@/app/(dashboard)/receipts/components/properties-inspector";
import { TemplateManager } from "@/app/(dashboard)/receipts/components/template-manager";
import { Button } from "@/components/ui/button";
import { Settings2, Eye } from "lucide-react";

const SimpleMode = () => (
  <div className="flex-1 overflow-y-auto p-8 animate-in fade-in slide-in-from-bottom-4 duration-500 custom-scrollbar">
    <ReceiptCanvas />
  </div>
);

const AdvancedMode = () => (
  <div className="flex-1 flex overflow-hidden h-full animate-in fade-in duration-300">
    {/* Left Panel - Component Library */}
    <div className="w-80 bg-white border-r border-gray-100 flex flex-col shadow-sm flex-shrink-0">
      <div className="p-6 border-b border-gray-50 bg-light/30 flex-shrink-0">
        <h2 className="text-lg font-bold text-night">Library</h2>
        <p className="text-sm text-muted-foreground">Add components to canvas</p>
      </div>
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <ComponentLibrary />
      </div>
    </div>

    {/* Center Panel - Canvas */}
    <div className="flex-1 bg-light/50 p-8 overflow-y-auto custom-scrollbar">
      <ReceiptCanvas />
    </div>

    {/* Right Panel - Properties Inspector */}
    <div className="w-80 bg-white border-l border-gray-100 flex flex-col shadow-sm flex-shrink-0">
      <div className="p-6 border-b border-gray-50 bg-light/30 flex-shrink-0">
        <h2 className="text-lg font-bold text-night">Properties</h2>
        <p className="text-sm text-muted-foreground">Edit selected item</p>
      </div>
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <PropertiesInspector />
      </div>
    </div>
  </div>
);

export default function ReceiptBuilder() {
  const store = useReceiptBuilderStore();
  const {
    mode,
    setMode,
    fetchReceiptComponents,
    fetchReceiptTemplates,
    fetchReceiptLayouts,
    isLoadingComponents,
    isLoadingTemplates,
  } = store;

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

  if (isLoadingComponents || isLoadingTemplates) {
    return (
      <div className="flex-1 bg-light flex items-center justify-center">
        <div className="text-center animate-in fade-in zoom-in duration-300">
          <div className="w-20 h-20 bg-gradient-to-br from-zirple-200 to-zirple-300 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-zirple-200/20 animate-bounce">
            <span className="text-white font-bold text-3xl">Z</span>
          </div>
          <p className="text-xl font-semibold text-night mb-2">
            Preparing your builder...
          </p>
          <p className="text-muted-foreground">
            Gathering components and templates
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-light overflow-hidden">
      {/* Main Header */}
      <header className="bg-white pt-6 pb-6 px-8 border-b border-gray-100 shadow-sm z-10 flex-shrink-0">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-black text-night mb-2 tracking-tight">
              Receipt <span className="text-zirple-200">Builder</span>
            </h1>
            <p className="text-muted-foreground text-lg">
              Design professional templates with ease.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <Button
              onClick={() => setMode(mode === "simple" ? "advanced" : "simple")}
              variant="outline"
              className="h-12 px-6 rounded-xl border-gray-200 text-zirple-200 font-bold hover:bg-zirple-100/10 transition-all shadow-sm"
            >
              {mode === "simple" ? (
                <>
                  <Settings2 className="w-5 h-5 mr-2" />
                  Advanced Mode
                </>
              ) : (
                <>
                  <Eye className="w-5 h-5 mr-2" />
                  Preview Mode
                </>
              )}
            </Button>
            <TemplateManager />
          </div>
        </div>
      </header>

      {/* Content Area */}
      <main className="flex-1 overflow-hidden relative">
        {mode === "simple" ? <SimpleMode /> : <AdvancedMode />}
      </main>
    </div>
  );
}