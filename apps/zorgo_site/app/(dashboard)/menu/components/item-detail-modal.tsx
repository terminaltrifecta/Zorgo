"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Pencil, Trash2, DollarSign, AlertCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { BaseMenuItem, Rule, Category } from "@zorgo/shared";
import { RuleEditorModal } from "./rule-editor-modal";
import { ItemModal } from "./item-modal";

interface ItemDetailModalProps {
  open: boolean; // Controls modal visibility
  item: BaseMenuItem | null; // Item to display details for
  categories: Category[]; // All categories for dropdown in edit
  franchiseId: number; // Franchise ID for data operations
  onOpenChange: (open: boolean) => void; // Callback to close modal
  onSuccess: () => void; // Callback to refresh parent after changes
}

interface RuleWithType extends Rule {
  isItemRule: boolean; // true = item-specific, false = category-wide
}

export function ItemDetailModal({
  open,
  onOpenChange,
  item,
  categories,
  franchiseId,
  onSuccess
}: ItemDetailModalProps) {
  const [rules, setRules] = useState<RuleWithType[]>([]);
  const [isLoadingRules, setIsLoadingRules] = useState(false);
  const [ruleEditorOpen, setRuleEditorOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<Rule | null>(null);
  const [itemEditOpen, setItemEditOpen] = useState(false);

  useEffect(() => {
    if (item && open) {
      loadRules();
    }
  }, [item, open]);

  async function loadRules() {
    if (!item) return;
    setIsLoadingRules(true);

    try {
      // Get item-specific rules (rules where item_id matches any variant)
      const variantIds = item.items.map(v => v.item_id);
      const { data: itemRules } = await supabase
        .schema("staging")
        .from("rules")
        .select("*")
        .in("item_id", variantIds);

      // Get category-wide rules (rules where category_id matches and item_id is null)
      const { data: categoryRules } = await supabase
        .schema("staging")
        .from("rules")
        .select("*")
        .eq("category_id", item.category_id)
        .is("item_id", null);

      const allRules: RuleWithType[] = [
        ...(itemRules || []).map(r => ({ ...r, isItemRule: true })),
        ...(categoryRules || []).map(r => ({ ...r, isItemRule: false }))
      ];

      setRules(allRules);
    } catch (error) {
      console.error("Error loading rules:", error);
    } finally {
      setIsLoadingRules(false);
    }
  }

  async function handleDeleteRule(ruleId: number) {
    if (!confirm("Delete this rule?")) return;

    await supabase.schema("staging").from("rules").delete().eq("rule_id", ruleId);
    await loadRules();
  }

  function handleAddRule() {
    setEditingRule(null);
    setRuleEditorOpen(true);
  }

  function handleEditRule(rule: Rule) {
    setEditingRule(rule);
    setRuleEditorOpen(true);
  }

  function handleRuleSuccess() {
    loadRules();
    onSuccess();
  }

  function handleItemEditSuccess() {
    onSuccess();
  }

  if (!item) return null;

  const categoryName = categories.find(c => c.category_id === item.category_id)?.name || "Unknown";
  const itemRules = rules.filter(r => r.isItemRule);
  const categoryRules = rules.filter(r => !r.isItemRule);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto pt-10">
          <DialogHeader>
            <div className="flex items-start justify-between">
              <div>
                <DialogTitle className="text-2xl">{item.name}</DialogTitle>
                <Badge variant="secondary" className="mt-2">{categoryName}</Badge>
              </div>
              <Button variant="outline" size="sm" onClick={() => setItemEditOpen(true)}>
                <Pencil className="h-4 w-4 mr-2" />
                Edit Item
              </Button>
            </div>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Variants Section */}
            <div>
              <h3 className="font-semibold mb-3">Size & Price Options</h3>
              <div className="space-y-2">
                {item.items.map((variant) => (
                  <div key={variant.item_id} className="flex items-center justify-between p-3 bg-gray-100 rounded-lg">
                    <span className="font-medium">{variant.name}</span>
                    <span className="flex items-center gap-1 text-lg font-semibold">
                      <DollarSign className="h-4 w-4" />
                      {(variant.price / 100).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Rules Section */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">Customization Rules</h3>
                <Button size="sm" onClick={handleAddRule} className="gap-2 bg-purple-600 hover:bg-purple-700">
                  <Plus className="h-4 w-4" />
                  Add Rule
                </Button>
              </div>

              {isLoadingRules ? (
                <p className="text-sm text-muted-foreground">Loading rules...</p>
              ) : rules.length === 0 ? (
                <p className="text-sm text-muted-foreground">No customization rules for this item yet.</p>
              ) : (
                <div className="space-y-4">
                  {/* Item-Specific Rules */}
                  {itemRules.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-2">ITEM-SPECIFIC RULES</p>
                      <div className="space-y-2">
                        {itemRules.map((rule) => (
                          <Card key={rule.rule_id} className="border-blue-200 bg-blue-50/50">
                            <CardContent className="p-4">
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-2">
                                    <Badge className="bg-blue-600">Item Rule</Badge>
                                    <span className="font-medium">{rule.group_name}</span>
                                  </div>
                                  <p className="text-sm text-muted-foreground">
                                    {rule.min_selection === rule.max_selection
                                      ? `Choose ${rule.min_selection}`
                                      : `Choose ${rule.min_selection}-${rule.max_selection}`}
                                    {rule.included_quantity > 0 && ` (${rule.included_quantity} free)`}
                                  </p>
                                </div>
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="icon" onClick={() => handleEditRule(rule)}>
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="icon" onClick={() => handleDeleteRule(rule.rule_id)}>
                                    <Trash2 className="h-4 w-4 text-red-600" />
                                  </Button>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Category-Wide Rules */}
                  {categoryRules.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground mb-2">CATEGORY-WIDE RULES</p>
                      <div className="space-y-2">
                        {categoryRules.map((rule) => (
                          <Card key={rule.rule_id} className="border-orange-200 border-dashed bg-orange-50/50">
                            <CardContent className="p-4">
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-2">
                                    <Badge className="bg-orange-600">Category Rule</Badge>
                                    <AlertCircle className="h-4 w-4 text-orange-600" />
                                    <span className="font-medium">{rule.group_name}</span>
                                  </div>
                                  <p className="text-sm text-muted-foreground">
                                    {rule.min_selection === rule.max_selection
                                      ? `Choose ${rule.min_selection}`
                                      : `Choose ${rule.min_selection}-${rule.max_selection}`}
                                    {rule.included_quantity > 0 && ` (${rule.included_quantity} free)`}
                                  </p>
                                  <p className="text-xs text-orange-700 mt-1">
                                    Applies to all items in {categoryName}
                                  </p>
                                </div>
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="icon" onClick={() => handleEditRule(rule)}>
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="icon" onClick={() => handleDeleteRule(rule.rule_id)}>
                                    <Trash2 className="h-4 w-4 text-red-600" />
                                  </Button>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <RuleEditorModal
        open={ruleEditorOpen}
        onOpenChange={setRuleEditorOpen}
        rule={editingRule}
        itemId={item.items[0]?.item_id || null}
        categoryId={item.category_id}
        categoryName={categoryName}
        onSuccess={handleRuleSuccess}
      />

      <ItemModal
        open={itemEditOpen}
        onOpenChange={setItemEditOpen}
        item={item}
        categories={categories}
        franchiseId={franchiseId}
        onSuccess={handleItemEditSuccess}
      />
    </>
  );
}
