"use client";

import { useReceiptBuilderStore } from "@/stores/print-store";
import { Button } from "@/components/ui/button";

export function TemplateSelector() {
  const store = useReceiptBuilderStore();
  const { receiptTemplates, activeTemplateId, setActiveTemplate } = store;

  const handleTemplateChange = (templateId: string) => {
    console.log("Changing template to:", templateId);
    setActiveTemplate(templateId);
  };

  return (
    <div className="flex gap-2">
      {receiptTemplates.map((template) => (
        <Button
          key={template.template_id}
          variant={
            activeTemplateId === template.template_id ? "default" : "outline"
          }
          onClick={() => handleTemplateChange(template.template_id)}
          className={`text-sm transition-all duration-200 ${
            activeTemplateId === template.template_id
              ? "bg-[#6636bf] hover:bg-[#5528a0] text-white shadow-lg"
              : "border-[#6636bf] text-[#6636bf] hover:bg-purple-50 hover:border-[#5528a0]"
          }`}
        >
          {template.template_name}
        </Button>
      ))}
    </div>
  );
}
