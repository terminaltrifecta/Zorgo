"use client";

import { useState } from "react";
import { useReceiptBuilderStore, TemplateType } from "@/stores/print-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Plus, ChevronDown, Save, Trash2 } from "lucide-react";

const templateTypeLabels: Record<TemplateType, string> = {
  CUSTOMER_SALE: "Customer Receipt",
  KITCHEN_ORDER: "Kitchen Order",
  SUPPLIER_ORDER: "Supplier Order",
};

export function TemplateManager() {
  const store = useReceiptBuilderStore();
  const {
    receiptTemplates,
    activeTemplateId,
    setActiveTemplate,
    createNewTemplate,
    saveTemplate,
    deleteTemplate,
    isSavingTemplate,
  } = store;
  const activeTemplate = store.getActiveTemplate();

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateType, setNewTemplateType] =
    useState<TemplateType>("CUSTOMER_SALE");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateTemplate = async () => {
    if (!newTemplateName.trim()) return;

    setIsCreating(true);
    const templateId = await createNewTemplate(
      newTemplateName.trim(),
      newTemplateType
    );

    if (templateId) {
      setShowCreateDialog(false);
      setNewTemplateName("");
      setNewTemplateType("CUSTOMER_SALE");
    }
    setIsCreating(false);
  };

  const handleSaveTemplate = async () => {
    await saveTemplate();
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (receiptTemplates.length <= 1) {
      alert("Cannot delete the last template");
      return;
    }

    if (confirm("Are you sure you want to delete this template?")) {
      await deleteTemplate(templateId);
    }
  };

  return (
    <div className="flex items-center gap-3">
      {/* Template Selector */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            className="min-w-[200px] justify-between shadow-md border-[rgba(0,0,0,0.1)] text-[#6636bf] hover:bg-[#6636bf]"
          >
            <span className="truncate">
              {activeTemplate
                ? activeTemplate.template_name
                : "Select Template"}
            </span>
            <ChevronDown
              className="w-4 h-4 ml-2 flex-shrink-0"
              aria-hidden="true"
            />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-[250px]">
          {receiptTemplates.map((template) => (
            <DropdownMenuItem
              key={template.template_id}
              onClick={() => setActiveTemplate(template.template_id)}
              className={
                activeTemplateId === template.template_id
                  ? "bg-purple-50 text-[#6636bf] font-medium"
                  : ""
              }
            >
              <div className="flex-1">
                <div className="font-medium">{template.template_name}</div>
                <div className="text-xs text-gray-500">
                  {templateTypeLabels[template.purpose as TemplateType]}
                </div>
              </div>
              {receiptTemplates.length > 1 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteTemplate(template.template_id);
                  }}
                  className="w-6 h-6 p-0 text-red-500 hover:text-red-700"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </Button>
              )}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setShowCreateDialog(true)}>
            <Plus className="w-4 h-4 mr-2" aria-hidden="true" />
            Create New Template
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Save Button */}
      <Button
        onClick={handleSaveTemplate}
        disabled={isSavingTemplate}
        className="bg-[#6636bf] hover:bg-[#5528a0] text-white shadow-md"
      >
        <Save className="w-4 h-4 mr-2" aria-hidden="true" />
        {isSavingTemplate ? "Saving..." : "Save"}
      </Button>

      {/* Create Template Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Receipt Template</DialogTitle>
            <DialogDescription>
              Choose a template type and name to get started with your new
              receipt layout.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="template-name">Template Name</Label>
              <Input
                id="template-name"
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                placeholder="e.g., Premium Customer Receipt"
                className="border-gray-200 focus:border-[#6636bf] focus:ring-[#6636bf]"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="template-type">Template Type</Label>
              <select
                value={newTemplateType}
                onChange={(e) =>
                  setNewTemplateType(e.target.value as TemplateType)
                }
                className="w-full px-3 py-2 border border-gray-200 rounded-md focus:border-[#6636bf] focus:ring-[#6636bf] focus:outline-none"
              >
                <option value="CUSTOMER_SALE">
                  Customer Receipt - Full receipt for customers
                </option>
                <option value="KITCHEN_ORDER">
                  Kitchen Order - Order ticket for kitchen staff
                </option>
                <option value="SUPPLIER_ORDER">
                  Supplier Order - Purchase order for suppliers
                </option>
              </select>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCreateDialog(false)}
              disabled={isCreating}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateTemplate}
              disabled={!newTemplateName.trim() || isCreating}
              className="bg-[#6636bf] hover:bg-[#5528a0] text-white"
            >
              {isCreating ? "Creating..." : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
