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
import { Plus, ChevronDown, Save, Trash2, Layout } from "lucide-react";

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

  const handleDeleteTemplate = async (e: React.MouseEvent, templateId: string) => {
    e.stopPropagation();
    if (receiptTemplates.length <= 1) {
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
            className="h-12 min-w-[240px] justify-between rounded-xl border-gray-200 bg-white px-4 font-bold text-night shadow-sm transition-all hover:border-zirple-200 hover:text-white "
          >
            <div className="flex items-center gap-2 overflow-hidden">
              <Layout className="h-4 w-4 text-zirple-200 shrink-0" />
              <span className="truncate">
                {activeTemplate ? activeTemplate.template_name : "Select Template"}
              </span>
            </div>
            <ChevronDown className="h-4 w-4 opacity-50 shrink-0" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[300px] rounded-xl p-2 shadow-xl">
          <div className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-muted-foreground/60">
            Available Templates
          </div>
          {receiptTemplates.map((template) => (
            <DropdownMenuItem
              key={template.template_id}
              onClick={() => setActiveTemplate(template.template_id)}
              className={`group flex items-center justify-between rounded-lg p-3 transition-colors ${
                activeTemplateId === template.template_id
                  ? "bg-zirple-100/10 text-zirple-200"
                  : "hover:bg-light"
              }`}
            >
              <div className="flex flex-col gap-0.5">
                <span className="font-bold">{template.template_name}</span>
                <span className="text-[10px] uppercase tracking-wide opacity-60">
                  {templateTypeLabels[template.purpose as TemplateType]}
                </span>
              </div>
              {receiptTemplates.length > 1 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => handleDeleteTemplate(e, template.template_id)}
                  className="h-8 w-8 rounded-lg p-0 text-red-400 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator className="my-2" />
          <DropdownMenuItem
            onClick={() => setShowCreateDialog(true)}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-zirple-100/10 p-3 font-bold text-zirple-200 hover:bg-zirple-100/20"
          >
            <Plus className="h-4 w-4" />
            Create New Template
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Save Button */}
      <Button
        onClick={() => saveTemplate()}
        disabled={isSavingTemplate}
        className="h-12 rounded-xl bg-zirple-200 px-6 font-bold text-white shadow-lg shadow-zirple-200/20 transition-all hover:bg-zirple-300 hover:shadow-xl active:scale-95 disabled:opacity-50"
      >
        {isSavingTemplate ? (
          <span className="flex items-center gap-2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            Saving...
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <Save className="h-4 w-4" />
            Save Layout
          </span>
        )}
      </Button>

      {/* Create Template Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="rounded-2xl border-none p-8 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black text-night">New Template</DialogTitle>
            <DialogDescription className="text-lg text-muted-foreground">
              Configure your new receipt layout.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-6 py-4">
            <div className="grid gap-3">
              <Label htmlFor="template-name" className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Template Name
              </Label>
              <Input
                id="template-name"
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                placeholder="e.g., Main Kitchen Printer"
                className="h-12 rounded-xl border-gray-100 bg-light/50 px-4 font-medium ring-zirple-200 focus-visible:ring-2"
              />
            </div>

            <div className="grid gap-3">
              <Label htmlFor="template-type" className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Purpose
              </Label>
              <select
                value={newTemplateType}
                onChange={(e) => setNewTemplateType(e.target.value as TemplateType)}
                className="h-12 rounded-xl border border-gray-100 bg-light/50 px-4 font-medium text-night outline-none ring-zirple-200 focus:ring-2"
              >
                {Object.entries(templateTypeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="ghost"
              onClick={() => setShowCreateDialog(false)}
              className="h-12 rounded-xl px-6 font-bold text-muted-foreground hover:bg-light"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateTemplate}
              disabled={!newTemplateName.trim() || isCreating}
              className="h-12 rounded-xl bg-zirple-200 px-8 font-bold text-white shadow-lg shadow-zirple-200/20 hover:bg-zirple-300"
            >
              {isCreating ? "Creating..." : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
