"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Search,
  FolderTree,
  Pencil,
  Trash2,
  DollarSign,
  Loader2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import { BaseMenuItem, Category, supabase, useGetMenuData } from "@zorgo";
import { ItemModal } from "./components/item-modal";
import { ItemDetailModal } from "./components/item-detail-modal";

export default function MenuPage() {
  // get rid of all page-level checks for auth. should be higher level
  const { user, isAuthenticated, isLoading: authLoading } = useAuth(true);

  const [selectedCategory, setSelectedCategory] = useState<number | "all">(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  // Modals
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BaseMenuItem | null>(null);
  const [detailItem, setDetailItem] = useState<BaseMenuItem | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryName, setCategoryName] = useState("");

  const menu = useGetMenuData();
  const franchiseId = 1;
  const locationId = 2;

  useEffect(() => {
    if (menu) loadData();
  }, [isAuthenticated]);

  async function loadData() {
    setIsLoading(true);
    await Promise.all([]);
    setIsLoading(false);
  }

  async function handleSaveCategory() {
    if (!categoryName.trim()) return;

    // save category to supabase
    // will be done in edit slice

    setCategoryDialogOpen(false);
    setCategoryName("");
    setEditingCategory(null);
  }

  async function handleDeleteCategory(categoryId: number) {
    if (!confirm("Delete this category?")) return;
    // delete category from supabase
    // will be done in edit slice
  }

  function openItemDetail(item: BaseMenuItem) {
    setDetailItem(item);
    setDetailModalOpen(true);
  }

  function handleAddItem() {
    setEditingItem(null);
    setItemModalOpen(true);
  }

  // run upon successful item save/delete/etc
  function handleItemSuccess() {
    if (detailModalOpen) {
      setDetailModalOpen(false);
    }
  }

  const filteredItems = menu.items.filter((item: BaseMenuItem) => {
    const matchesSearch = item.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesCategory =
      selectedCategory === "all" || item.category_id === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const groupedItems = menu.categories
    .map((category) => ({
      category,
      items: filteredItems.filter(
        (item) => item.category_id === category.category_id
      ),
    }))
    .filter((group) => group.items.length > 0);

  // should be higher level for all pages
  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">
          Please log in to manage your menu.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="border-b bg-card/50 backdrop-blur-sm">
        <div className="p-6">
          <h1 className="text-3xl font-bold text-gray-900">Menu Management</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your menu items and customization rules
          </p>

          {/* Filters & Actions */}
          <div className="pt-4">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
                <Input
                  placeholder="Search items..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>

              <Select
                value={selectedCategory.toString()}
                onValueChange={(v) =>
                  setSelectedCategory(v === "all" ? "all" : Number(v))
                }
              >
                <SelectTrigger className="w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {menu.categories.map((cat) => (
                    <SelectItem
                      key={cat.category_id}
                      value={cat.category_id.toString()}
                    >
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button
                variant="outline"
                onClick={() => {
                  setEditingCategory(null);
                  setCategoryName("");
                  setCategoryDialogOpen(true);
                }}
                className="gap-2"
              >
                <FolderTree className="h-4 w-4" />
                Manage Categories
              </Button>

              <Button
                onClick={handleAddItem}
                className="gap-2 bg-purple-600 hover:bg-purple-700"
              >
                <Plus className="h-4 w-4" />
                Add Item
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex-1 p-6 space-y-6">
        {/* Items Grouped by Category */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader className="h-24 bg-gray-200" />
              </Card>
            ))}
          </div>
        ) : groupedItems.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <p className="text-muted-foreground">
                {searchQuery
                  ? "No items found"
                  : "No menu items yet. Add your first item to get started!"}
              </p>
            </CardContent>
          </Card>
        ) : (
          groupedItems.map(({ category, items: categoryItems }) => (
            <div key={category.category_id} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                  <FolderTree className="h-6 w-6 text-purple-600" />
                  {category.name}
                </h2>
                <Badge variant="secondary">{categoryItems.length} items</Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {categoryItems.map((item) => (
                  <Card
                    key={item.base_item_id}
                    className="hover:shadow-lg transition-shadow cursor-pointer"
                    onClick={() => openItemDetail(item)}
                  >
                    <CardHeader className="pb-3">
                      <CardTitle className="text-lg">{item.name}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {item.items.map((variant) => (
                          <div
                            key={variant.item_id}
                            className="flex items-center justify-between text-sm"
                          >
                            <span className="text-muted-foreground">
                              {variant.name}
                            </span>
                            <span className="font-medium flex items-center gap-1">
                              <DollarSign className="h-3 w-3" />
                              {(variant.price / 100).toFixed(2)}
                            </span>
                          </div>
                        ))}
                        {item.items.length === 0 && (
                          <p className="text-sm text-muted-foreground italic">
                            No variants
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Category Management Dialog */}
      <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage Categories</DialogTitle>
            <DialogDescription>
              Add, edit, or delete menu categories
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="category-name">
                {editingCategory ? "Edit Category" : "Add New Category"}
              </Label>
              <Input
                id="category-name"
                placeholder="e.g., Appetizers, Main Course"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSaveCategory()}
              />
              <Button
                onClick={handleSaveCategory}
                disabled={!categoryName.trim()}
                className="w-full"
              >
                {editingCategory ? "Save Changes" : "Add Category"}
              </Button>
            </div>

            <div className="space-y-2">
              <Label>Existing Categories</Label>
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {menu.categories.map((cat) => (
                  <div
                    key={cat.category_id}
                    className="flex items-center justify-between p-2 bg-gray-50 rounded"
                  >
                    <span>{cat.name}</span>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingCategory(cat);
                          setCategoryName(cat.name);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteCategory(cat.category_id)}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setCategoryDialogOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ItemModal
        open={itemModalOpen}
        onOpenChange={setItemModalOpen}
        item={editingItem}
        categories={menu.categories}
        franchiseId={franchiseId}
        onSuccess={handleItemSuccess}
      />

      <ItemDetailModal
        open={detailModalOpen}
        onOpenChange={setDetailModalOpen}
        item={detailItem}
        categories={menu.categories}
        franchiseId={franchiseId}
        onSuccess={handleItemSuccess}
      />
    </div>
  );
}
