"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, AlertTriangle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/lib/supabase";
import type { Rule, BaseMenuItem } from "@zorgo/shared";

interface RuleEditorModalProps {
  open: boolean; // Controls modal visibility
  onOpenChange: (open: boolean) => void; // Callback to close modal
  rule: Rule | null; // Rule to edit, null for creating new
  itemId: number | null; // Specific item_id if creating item-specific rule
  categoryId: number; // Category ID for this rule's context
  categoryName: string; // Category name for warning display
  onSuccess: () => void; // Callback to refresh parent data after save
}

export function RuleEditorModal({
  open,
  onOpenChange,
  rule,
  itemId,
  categoryId,
  categoryName,
  onSuccess
}: RuleEditorModalProps) {
  const [title, setTitle] = useState("");
  const [applyTo, setApplyTo] = useState<"item" | "category">(itemId ? "item" : "category");
  const [minSelection, setMinSelection] = useState(0);
  const [maxSelection, setMaxSelection] = useState(1);
  const [includedQty, setIncludedQty] = useState(0);
  const [categoryWarningConfirmed, setCategoryWarningConfirmed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (rule) {
      setTitle(rule.group_name);
      setApplyTo(rule.item_id ? "item" : "category");
      setMinSelection(rule.min_selection);
      setMaxSelection(rule.max_selection);
      setIncludedQty(rule.included_quantity);
      setCategoryWarningConfirmed(false);
    } else {
      setTitle("");
      setApplyTo(itemId ? "item" : "category");
      setMinSelection(0);
      setMaxSelection(1);
      setIncludedQty(0);
      setCategoryWarningConfirmed(false);
    }
  }, [rule, itemId, open]);

  async function handleSave() {
    if (!title) return;
    if (applyTo === "category" && !categoryWarningConfirmed) return;

    setIsSaving(true);

    try {
      const ruleData = {
        group_name: title,
        item_id: applyTo === "item" ? itemId : null,
        category_id: applyTo === "category" ? categoryId : null,
        min_selection: minSelection,
        max_selection: maxSelection,
        included_quantity: includedQty,
      };

      if (rule) {
        await supabase.schema("staging").from("rules")
          .update(ruleData).eq("rule_id", rule.rule_id);
      } else {
        await supabase.schema("staging").from("rules").insert(ruleData);
      }

      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving rule:", error);
    } finally {
      setIsSaving(false);
    }
  }

  const isCategoryRule = applyTo === "category";
  const isValid = title && minSelection <= maxSelection && (!isCategoryRule || categoryWarningConfirmed);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{rule ? "Edit Customization Rule" : "Add Customization Rule"}</DialogTitle>
          <DialogDescription>
            Define what customers can choose when ordering this item
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-2">
            <Label htmlFor="title">What can customers choose?</Label>
            <Input id="title" placeholder="e.g., Choose Your Toppings, Select a Side"
              value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="applyTo">Apply this rule to</Label>
            <Select value={applyTo} onValueChange={(v) => setApplyTo(v as "item" | "category")}>
              <SelectTrigger id="applyTo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="item">This item only</SelectItem>
                <SelectItem value="category">All items in {categoryName}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isCategoryRule && (
            <Card className="border-orange-200 bg-orange-50">
              <CardContent className="pt-6 space-y-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-medium text-orange-900">Category-Wide Rule</p>
                    <p className="text-sm text-orange-700">
                      This rule will affect ALL items in the "{categoryName}" category
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="confirm"
                    checked={categoryWarningConfirmed}
                    onCheckedChange={(checked) => setCategoryWarningConfirmed(checked as boolean)}
                  />
                  <label htmlFor="confirm" className="text-sm text-orange-900 cursor-pointer">
                    I understand this will affect all items in this category
                  </label>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="min">Minimum Selections</Label>
                  <Input id="min" type="number" min="0" value={minSelection}
                    onChange={(e) => setMinSelection(Number(e.target.value))} />
                  <p className="text-xs text-muted-foreground">0 = optional</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="max">Maximum Selections</Label>
                  <Input id="max" type="number" min="1" value={maxSelection}
                    onChange={(e) => setMaxSelection(Number(e.target.value))} />
                  <p className="text-xs text-muted-foreground">Max they can choose</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="included">Free Selections Included</Label>
                <Input id="included" type="number" min="0" max={maxSelection} value={includedQty}
                  onChange={(e) => setIncludedQty(Number(e.target.value))} />
                <p className="text-xs text-muted-foreground">
                  How many are free? Additional selections cost extra
                </p>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm font-medium text-blue-900">Preview:</p>
                <p className="text-sm text-blue-700">
                  {minSelection === 0 ? "Optional: " : "Required: "}
                  {minSelection === maxSelection ? `Choose ${minSelection}` : `Choose ${minSelection}-${maxSelection}`}
                  {includedQty > 0 && ` (${includedQty} free)`}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>Cancel</Button>
          <Button onClick={handleSave} disabled={!isValid || isSaving} className="gap-2">
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {rule ? "Save Changes" : "Create Rule"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
