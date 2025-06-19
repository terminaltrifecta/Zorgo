"use client";

import { useState, useEffect } from "react";
import { Check, CheckCircle, Loader2, AlertCircle } from "lucide-react";
import Sidebar from "@/components/sidebar";
import { useReceiptStore, receiptTemplates } from "@/stores/print-store";
import useAuthStore from "@/stores/auth-store";

export default function ReceiptSettings() {
  const settings = useReceiptStore((state) => state.settings);
  const selectedTemplate = useReceiptStore((state) => state.selectedTemplate);
  const isLoading = useReceiptStore((state) => state.isLoading);
  const error = useReceiptStore((state) => state.error);
  const { setSelectedTemplate, loadSettings, applyPreset, clearError } =
    useReceiptStore();

  const franchiseId = useAuthStore(
    (state) => state.franchiseInfo?.franchise_id
  )?.toString();

  useEffect(() => {
    if (franchiseId) {
      loadSettings(franchiseId);
    }
  }, [franchiseId, loadSettings]);

  // Auto-select template based on current settings
  useEffect(() => {
    if (!settings || selectedTemplate) return;

    const templateMatchers = {
      friendly_casual: () =>
        settings.thank_you_text?.includes("See you again soon"),
      classic_professional: () =>
        settings.thank_you_text === "Thank you for dining with us!" &&
        settings.header_font_size === 18,
      modern_minimalist: () =>
        !settings.thank_you_text && !settings.footer_promotional_text,
    };

    const matchingTemplate = receiptTemplates.find((template) =>
      templateMatchers[template.preset_key as keyof typeof templateMatchers]?.()
    );

    if (matchingTemplate) setSelectedTemplate(matchingTemplate.id);
  }, [settings, selectedTemplate, setSelectedTemplate]);

  function ReceiptPreview({ templateId }: { templateId: number }) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-4 h-64 relative">
        {/* Mock receipt preview */}
        <div className="flex flex-col items-center mb-3">
          <div className="w-12 h-12 bg-[#6636bf] rounded-lg mb-2" />
          <p className="text-xs font-bold">ZORGO RECEIPT</p>
        </div>

        <div className="space-y-1">
          {Array.from({
            length: templateId === 3 ? 8 : templateId === 2 ? 5 : 4,
          }).map((_, i) => (
            <div
              key={i}
              className={`h-2 bg-[#c3b1e4] rounded ${i % 2 === 0 ? "w-full" : "w-3/4"}`}
            />
          ))}
        </div>

        <div className="absolute bottom-4 left-4 right-4">
          <div className="w-8 h-8 bg-gray-300 rounded-full mx-auto" />
        </div>
      </div>
    );
  }

  async function handleSavePreference() {
    if (!selectedTemplate || !franchiseId) return;

    const template = receiptTemplates.find((t) => t.id === selectedTemplate);
    if (!template) return;

    try {
      await applyPreset(franchiseId, template.preset_key);

      // Show success message (you can replace with your toast system)
      alert(`${template.name} preference saved successfully!`);
    } catch (error) {
      console.error("Failed to save preference:", error);
    }
  }

  function handlePreviewReceipt() {
    if (!selectedTemplate) return;

    const template = receiptTemplates.find((t) => t.id === selectedTemplate);
    console.log("Previewing template:", template);

    // Here you would implement preview logic
    // For now, just log the current settings
    console.log("Current settings:", settings);
    alert(`Preview for ${template?.name} - Check console for settings`);
  }

  // Error Alert Component
  function ErrorAlert() {
    if (!error) return null;

    return (
      <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center">
        <AlertCircle className="text-red-500 mr-2" size={20} />
        <div className="flex-1">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
        <button
          onClick={clearError}
          className="text-red-500 hover:text-red-700 ml-2"
        >
          ×
        </button>
      </div>
    );
  }

  return (
    <Sidebar>
      <div className="flex-1 bg-gray-50 overflow-auto">
        {/* Header */}
        <div className="bg-white pt-16 pb-6 px-6 shadow-sm">
          <h1 className="text-2xl font-bold text-[#1e1e1e] mb-2">
            Receipt Settings
          </h1>
          <p className="text-[#737272] text-base">
            Select Your Zorgo Receipt Preference
          </p>
        </div>

        {/* Template Selection */}
        <div className="p-6">
          <ErrorAlert />

          <h2 className="text-lg font-semibold text-[#1e1e1e] mb-4">
            Choose Receipt Template
          </h2>

          {isLoading && !settings ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="animate-spin text-[#6636bf]" size={32} />
              <span className="ml-2 text-[#737272]">Loading settings...</span>
            </div>
          ) : (
            <div className="space-y-4">
              {receiptTemplates.map((template) => (
                <button
                  key={template.id}
                  onClick={() => setSelectedTemplate(template.id)}
                  disabled={isLoading}
                  className={`w-full bg-white rounded-xl p-4 shadow-sm border-2 transition-colors ${
                    selectedTemplate === template.id
                      ? "border-[#6636bf]"
                      : "border-transparent hover:border-gray-200"
                  } ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  <div className="flex">
                    {/* Template Info */}
                    <div className="flex-1 mr-4 text-left">
                      <div className="flex items-center mb-2">
                        <h3 className="text-lg font-semibold text-[#1e1e1e]">
                          {template.name}
                        </h3>
                        {selectedTemplate === template.id && (
                          <div className="ml-2 w-6 h-6 bg-[#6636bf] rounded-full flex items-center justify-center">
                            <Check size={16} className="text-white" />
                          </div>
                        )}
                      </div>
                      <p className="text-[#737272] text-sm mb-4">
                        {template.description}
                      </p>

                      {/* Features */}
                      <div className="space-y-1">
                        <div className="flex items-center">
                          <CheckCircle size={16} className="text-[#6636bf]" />
                          <span className="text-xs text-[#737272] ml-2">
                            Professional layout
                          </span>
                        </div>
                        <div className="flex items-center">
                          <CheckCircle size={16} className="text-[#6636bf]" />
                          <span className="text-xs text-[#737272] ml-2">
                            Custom branding
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Preview */}
                    <div className="w-32">
                      <ReceiptPreview templateId={template.id} />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-8 space-y-3">
            <button
              onClick={handleSavePreference}
              className={`w-full py-4 px-6 rounded-xl font-semibold text-base transition-colors flex items-center justify-center ${
                selectedTemplate && !isLoading
                  ? "bg-[#6636bf] text-white hover:bg-[#5528a0]"
                  : "bg-gray-300 text-gray-500 cursor-not-allowed"
              }`}
              disabled={!selectedTemplate || isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="animate-spin mr-2" size={20} />
                  Saving...
                </>
              ) : (
                "Save Preference"
              )}
            </button>

            <button
              onClick={handlePreviewReceipt}
              className="w-full py-4 px-6 rounded-xl border border-[#6636bf] text-[#6636bf] font-semibold text-base hover:bg-[#6636bf] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={isLoading}
            >
              Preview Receipt
            </button>
          </div>
        </div>
      </div>
    </Sidebar>
  );
}
