"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { BaseMenuItem, Category } from "@zorgo/shared";

interface ItemModalProps {
  open: boolean; // Controls modal visibility
  onOpenChange: (open: boolean) => void; // Callback to close modal
  item: BaseMenuItem | null; // Item to edit, null for creating new item
  categories: Category[]; // Available categories for dropdown selection
  franchiseId: number; // Franchise ID to associate with created items
  onSuccess: () => void; // Callback to refresh parent data after save
}

interface VariantInput {
  id?: number; // item_id for existing variants, undefined for new
  name: string; // Variant name (e.g., "Small", "Medium", "Large")
  price: string; // Price in dollars as string for input compatibility
}

export function ItemModal({ open, onOpenChange, item, categories, franchiseId, onSuccess }: ItemModalProps) {
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [variants, setVariants] = useState<VariantInput[]>([{ name: "Regular", price: "" }]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (item) {
      setName(item.name);
      setCategoryId(item.category_id);
      setVariants(item.items.length > 0 ? item.items.map(v => ({
        id: v.item_id,
        name: v.name,
        price: (v.price / 100).toFixed(2) // Convert cents to dollars
      })) : [{ name: "Regular", price: "" }]);
    } else {
      setName("");
      setCategoryId(null);
      setVariants([{ name: "Regular", price: "" }]);
    }
  }, [item, open]);

  async function handleSave() {
    if (!name || !categoryId) return;
    setIsSaving(true);

    try {
      if (item) {
        await supabase.schema("staging").from("base_items")
          .update({ name, category_id: categoryId })
          .eq("base_item_id", item.base_item_id);

        const existingIds = variants.filter(v => v.id).map(v => v.id);
        const idsToDelete = item.items.map(v => v.item_id).filter(id => !existingIds.includes(id));

        if (idsToDelete.length > 0) {
          await supabase.schema("staging").from("items").delete().in("item_id", idsToDelete);
        }

        for (const variant of variants) {
          const price = Math.round(parseFloat(variant.price || "0") * 100); // Convert dollars to cents
          if (variant.id) {
            await supabase.schema("staging").from("items")
              .update({ name: variant.name, price }).eq("item_id", variant.id);
          } else {
            await supabase.schema("staging").from("items")
              .insert({ base_item_id: item.base_item_id, name: variant.name, price });
          }
        }
      } else {
        const { data: baseItem } = await supabase.schema("staging").from("base_items")
          .insert({ name, category_id: categoryId, franchise_id: franchiseId }).select("base_item_id").single();

        if (baseItem) {
          const variantsToInsert = variants.filter(v => v.name && v.price).map(v => ({
            base_item_id: baseItem.base_item_id,
            name: v.name,
            price: Math.round(parseFloat(v.price) * 100), // Convert dollars to cents
          }));

          if (variantsToInsert.length > 0) {
            await supabase.schema("staging").from("items").insert(variantsToInsert);
          }
        }
      }

      onSuccess();
      onOpenChange(false);
    } catch (error) {
      console.error("Error saving item:", error);
    } finally {
      setIsSaving(false);
    }
  }

  const isValid = name && categoryId && variants.some(v => v.name && v.price);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{item ? "Edit Menu Item" : "Add Menu Item"}</DialogTitle>
          <DialogDescription>
            {item ? "Update the item details and variants" : "Create a new menu item with size or variant options"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-2">
            <Label htmlFor="name">Item Name</Label>
            <Input id="name" placeholder="e.g., Classic Burger, Margherita Pizza"
              value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Category</Label>
            <Select value={categoryId?.toString()} onValueChange={(v) => setCategoryId(Number(v))}>
              <SelectTrigger id="category">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat.category_id} value={cat.category_id.toString()}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Size & Price Options</Label>
              <Button type="button" variant="outline" size="sm"
                onClick={() => setVariants([...variants, { name: "", price: "" }])} className="gap-2">
                <Plus className="h-4 w-4" /> Add Option
              </Button>
            </div>

            <div className="space-y-3">
              {variants.map((variant, index) => (
                <Card key={index}>
                  <CardContent className="p-4">
                    <div className="flex items-end gap-3">
                      <div className="flex-1 space-y-2">
                        <Label className="text-xs text-muted-foreground">Size / Variant Name</Label>
                        <Input placeholder="e.g., Small, Medium, Large" value={variant.name}
                          onChange={(e) => {
                            const updated = [...variants];
                            if (updated[index]) {
                              updated[index].name = e.target.value;
                            }
                            setVariants(updated);
                          }} />
                      </div>
                      <div className="w-32 space-y-2">
                        <Label className="text-xs text-muted-foreground">Price ($)</Label>
                        <Input type="number" step="0.01" placeholder="0.00" value={variant.price}
                          onChange={(e) => {
                            const updated = [...variants];
                            if (updated[index]) {
                              updated[index].price = e.target.value;
                            }
                            setVariants(updated);
                          }} />
                      </div>
                      {variants.length > 1 && (
                        <Button type="button" variant="ghost" size="icon"
                          onClick={() => setVariants(variants.filter((_, i) => i !== index))}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>Cancel</Button>
          <Button onClick={handleSave} disabled={!isValid || isSaving} className="gap-2">
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {item ? "Save Changes" : "Create Item"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
