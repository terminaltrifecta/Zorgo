"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Plus, Pencil, Trash2, Sliders, Search } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Rule, BaseMenuItem } from "@zorgo/shared";
import { Badge } from "@/components/ui/badge";
import { CustomizationModal } from "./customization-modal";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface CustomizationTabProps {
  franchiseId: number; // Franchise ID to filter customization rules by franchise ownership
}

interface RuleWithItem extends Rule {
  itemName?: string; // Display name of the item this rule applies to
}

export function CustomizationTab({ franchiseId }: CustomizationTabProps) {
  const [rules, setRules] = useState<RuleWithItem[]>([]);
  const [menuItems, setMenuItems] = useState<BaseMenuItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RuleWithItem | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [ruleToDelete, setRuleToDelete] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setIsLoading(true);
    await Promise.all([loadMenuItems(), loadRules()]);
    setIsLoading(false);
  }

  async function loadMenuItems() {
    const { data: baseItems } = await supabase
      .schema("staging")
      .from("base_items")
      .select("base_item_id, category_id, name")
      .eq("franchise_id", franchiseId)
      .order("name");

    if (!baseItems) return;

    const itemsWithVariants = await Promise.all(
      baseItems.map(async (base) => {
        const { data: variants } = await supabase
          .schema("staging")
          .from("items")
          .select("item_id, name, price")
          .eq("base_item_id", base.base_item_id);

        return {
          base_item_id: base.base_item_id,
          category_id: base.category_id,
          franchise_id: franchiseId,
          name: base.name,
          items: variants || [],
        };
      })
    );

    setMenuItems(itemsWithVariants);
  }

  async function loadRules() {
    const { data } = await supabase
      .schema("staging")
      .from("rules")
      .select("*")
      .order("group_name");

    if (!data) return;

    const rulesWithItems = await Promise.all(
      data.map(async (rule) => {
        let itemName = "All Items";

        if (rule.item_id) {
          const { data: item } = await supabase
            .schema("staging")
            .from("items")
            .select("name")
            .eq("item_id", rule.item_id)
            .single();

          itemName = item?.name || "Unknown Item";
        }

        const { data: ruleItems } = await supabase
          .schema("staging")
          .from("rule_items")
          .select("item_id, upcharge_price")
          .eq("rule_id", rule.rule_id);

        const { data: ruleComponents } = await supabase
          .schema("staging")
          .from("rule_components")
          .select("component_id, upcharge_price")
          .eq("rule_id", rule.rule_id);

        return {
          rule_id: rule.rule_id,
          item_id: rule.item_id,
          category_id: rule.category_id,
          group_name: rule.group_name,
          min_selection: rule.min_selection,
          max_selection: rule.max_selection,
          included_quantity: rule.included_quantity,
          itemName,
          items: ruleItems?.map(ri => ({ item_id: ri.item_id, name: "", upcharge_price: ri.upcharge_price })) || [],
          components: ruleComponents?.map(rc => ({ component_id: rc.component_id, name: "", upcharge_price: rc.upcharge_price })) || [],
        };
      })
    );

    setRules(rulesWithItems);
  }

  async function handleDelete() {
    if (!ruleToDelete) return;

    await supabase
      .schema("staging")
      .from("rules")
      .delete()
      .eq("rule_id", ruleToDelete);

    await loadRules();
    setDeleteDialogOpen(false);
    setRuleToDelete(null);
  }

  const filteredRules = rules.filter(rule =>
    rule.group_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    rule.itemName?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getSelectionText = (rule: RuleWithItem) => {
    if (rule.min_selection === rule.max_selection) {
      return `Choose ${rule.min_selection}`;
    }
    return `Choose ${rule.min_selection}-${rule.max_selection}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Customization Options</h2>
          <p className="text-sm text-muted-foreground">
            Let customers customize their orders with add-ons, toppings, and choices
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingRule(null);
            setDialogOpen(true);
          }}
          className="gap-2 bg-purple-600 hover:bg-purple-700"
        >
          <Plus className="h-4 w-4" />
          Add Option
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
        <Input
          placeholder="Search customization options..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="h-32 bg-gray-200" />
            </Card>
          ))}
        </div>
      ) : filteredRules.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Sliders className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">
              {searchQuery ? "No options found" : "No customization options yet. Add options to let customers personalize their orders!"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredRules.map((rule) => (
            <Card key={rule.rule_id} className="hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg">{rule.group_name}</CardTitle>
                    <CardDescription className="mt-1">
                      For: {rule.itemName}
                    </CardDescription>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditingRule(rule);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setRuleToDelete(rule.rule_id);
                        setDeleteDialogOpen(true);
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-2 flex-wrap">
                  <Badge variant="secondary">{getSelectionText(rule)}</Badge>
                  {rule.included_quantity > 0 && (
                    <Badge variant="outline" className="border-green-200 text-green-700">
                      {rule.included_quantity} free
                    </Badge>
                  )}
                  <Badge variant="outline">
                    {rule.items && rule.items.length > 0
                      ? `${rule.items.length} items`
                      : `${rule.components?.length || 0} components`}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {rule.min_selection === 0 ? "Optional" : "Required"}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CustomizationModal
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        rule={editingRule}
        menuItems={menuItems}
        franchiseId={franchiseId}
        onSuccess={loadRules}
      />

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Customization Option?</DialogTitle>
            <DialogDescription>
              This will permanently delete this customization option. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleDelete} className="bg-red-600 hover:bg-red-700">Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
