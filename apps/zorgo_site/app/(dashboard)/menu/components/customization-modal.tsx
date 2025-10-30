"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Rule, BaseMenuItem } from "@zorgo/shared";

interface CustomizationModalProps {
  open: boolean; // Controls modal visibility
  onOpenChange: (open: boolean) => void; // Callback to close modal
  rule: Rule | null; // Rule to edit, null for creating new customization option
  menuItems: BaseMenuItem[]; // Available menu items for item selection dropdown
  franchiseId: number; // Franchise ID for filtering and associating rules (future use)
  onSuccess: () => void; // Callback to refresh parent data after save
}

export function CustomizationModal({ open, onOpenChange, rule, menuItems, franchiseId, onSuccess }: CustomizationModalProps) {
  const [title, setTitle] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [minSelection, setMinSelection] = useState(0);
  const [maxSelection, setMaxSelection] = useState(1);
  const [includedQty, setIncludedQty] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (rule) {
      setTitle(rule.group_name);
      setSelectedItemId(rule.item_id || null);
      setMinSelection(rule.min_selection);
      setMaxSelection(rule.max_selection);
      setIncludedQty(rule.included_quantity);
    } else {
      setTitle("");
      setSelectedItemId(null);
      setMinSelection(0);
      setMaxSelection(1);
      setIncludedQty(0);
    }
  }, [rule, open]);

  async function handleSave() {
    if (!title) return;
    setIsSaving(true);

    try {
      const ruleData = {
        group_name: title,
        item_id: selectedItemId,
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
      console.error("Error saving customization:", error);
    } finally {
      setIsSaving(false);
    }
  }

  const allVariants = menuItems.flatMap(item =>
    item.items.map(variant => ({ ...variant, baseItemName: item.name }))
  );

  const isValid = title && minSelection <= maxSelection;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{rule ? "Edit Customization Option" : "Add Customization Option"}</DialogTitle>
          <DialogDescription>
            Let customers customize their orders by choosing toppings, add-ons, or preferences
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-2">
            <Label htmlFor="title">What can customers choose?</Label>
            <Input id="title" placeholder="e.g., Choose Your Toppings, Select a Side, Pick Your Sauce"
              value={title} onChange={(e) => setTitle(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              This is what customers will see when customizing their order
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="item">Which menu item is this for?</Label>
            <Select value={selectedItemId?.toString() || "all"}
              onValueChange={(v) => setSelectedItemId(v === "all" ? null : Number(v))}>
              <SelectTrigger id="item">
                <SelectValue placeholder="Select an item" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Items</SelectItem>
                {allVariants.map((variant) => (
                  <SelectItem key={variant.item_id} value={variant.item_id.toString()}>
                    {variant.baseItemName} - {variant.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="min">Minimum Selections</Label>
                  <Input id="min" type="number" min="0" value={minSelection}
                    onChange={(e) => setMinSelection(Number(e.target.value))} />
                  <p className="text-xs text-muted-foreground">
                    How many must customers choose? (0 = optional)
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="max">Maximum Selections</Label>
                  <Input id="max" type="number" min="1" value={maxSelection}
                    onChange={(e) => setMaxSelection(Number(e.target.value))} />
                  <p className="text-xs text-muted-foreground">
                    How many can customers choose at most?
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="included">Free Selections Included</Label>
                <Input id="included" type="number" min="0" max={maxSelection} value={includedQty}
                  onChange={(e) => setIncludedQty(Number(e.target.value))} />
                <p className="text-xs text-muted-foreground">
                  How many selections are free? Additional selections will cost extra
                </p>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-2">
                <p className="text-sm font-medium text-blue-900">Preview:</p>
                <p className="text-sm text-blue-700">
                  {minSelection === 0 ? "Optional: " : "Required: "}
                  {minSelection === maxSelection ? `Choose ${minSelection}` : `Choose ${minSelection}-${maxSelection}`}
                  {includedQty > 0 && ` (${includedQty} free)`}
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
            <p className="text-sm text-muted-foreground">
              <strong>Next step:</strong> After creating this option, you'll be able to add the specific choices
              (items or components) that customers can select from.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>Cancel</Button>
          <Button onClick={handleSave} disabled={!isValid || isSaving} className="gap-2">
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {rule ? "Save Changes" : "Create Option"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
