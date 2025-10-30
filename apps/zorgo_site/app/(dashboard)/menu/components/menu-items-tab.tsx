"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Search, Pencil, Trash2, DollarSign } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { BaseMenuItem, Category } from "@zorgo/shared";
import { ItemModal } from "./item-modal";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface MenuItemsTabProps {
  franchiseId: number; // Franchise ID to filter menu items by franchise ownership
}

export function MenuItemsTab({ franchiseId }: MenuItemsTabProps) {
  const [items, setItems] = useState<BaseMenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BaseMenuItem | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [franchiseId]);

  async function loadData() {
    setIsLoading(true);
    await Promise.all([loadCategories(), loadItems()]);
    setIsLoading(false);
  }

  async function loadCategories() {
    const { data } = await supabase
      .schema("staging")
      .from("categories")
      .select("category_id, name")
      .order("name");

    if (data) setCategories(data);
  }

  async function loadItems() {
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

    setItems(itemsWithVariants);
  }

  async function handleDelete() {
    if (!itemToDelete) return;

    await supabase
      .schema("staging")
      .from("base_items")
      .delete()
      .eq("base_item_id", itemToDelete);

    await loadItems();
    setDeleteDialogOpen(false);
    setItemToDelete(null);
  }

  const filteredItems = items.filter(item =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getCategoryName = (categoryId: number) =>
    categories.find(c => c.category_id === categoryId)?.name || "Uncategorized";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="Search menu items..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button
          onClick={() => {
            setEditingItem(null);
            setDialogOpen(true);
          }}
          className="gap-2 bg-purple-600 hover:bg-purple-700"
        >
          <Plus className="h-4 w-4" />
          Add Item
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="h-24 bg-gray-200" />
            </Card>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground">
              {searchQuery ? "No items found" : "No menu items yet. Add your first item to get started!"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <Card key={item.base_item_id} className="hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg">{item.name}</CardTitle>
                    <Badge variant="secondary" className="mt-1">
                      {getCategoryName(item.category_id)}
                    </Badge>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditingItem(item);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setItemToDelete(item.base_item_id);
                        setDeleteDialogOpen(true);
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {item.items.map((variant) => (
                    <div key={variant.item_id} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{variant.name}</span>
                      <span className="font-medium flex items-center gap-1">
                        <DollarSign className="h-3 w-3" />
                        {(variant.price / 100).toFixed(2)}
                      </span>
                    </div>
                  ))}
                  {item.items.length === 0 && (
                    <p className="text-sm text-muted-foreground italic">No variants</p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ItemModal
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        item={editingItem}
        categories={categories}
        franchiseId={franchiseId}
        onSuccess={loadItems}
      />

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Menu Item?</DialogTitle>
            <DialogDescription>
              This will permanently delete this item and all its variants. This action cannot be undone.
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
