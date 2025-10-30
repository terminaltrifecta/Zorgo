"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { ChefHat, FolderTree, Sliders, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

import { MenuItemsTab } from "./components/menu-items-tab";
import { CategoriesTab } from "./components/categories-tab";
import { CustomizationTab } from "./components/customization-tab";

export default function MenuPage() {
  const { user, isAuthenticated, isLoading } = useAuth(true);
  const [activeTab, setActiveTab] = useState("items");

  // TODO: Fetch franchise_id from user metadata/profile instead of hardcoding
  const franchiseId = 1; // Hardcoded for now - should come from user's franchise association

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Please log in to manage your menu.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="border-b bg-card/50 backdrop-blur-sm">
        <div className="flex items-center justify-between p-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Menu Management</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage your menu items, categories, and customization options
            </p>
          </div>
        </div>
      </header>

      <div className="flex-1 p-6">
        <Card className="p-6">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-3 max-w-2xl">
              <TabsTrigger value="items" className="gap-2">
                <ChefHat className="h-4 w-4" />
                Menu Items
              </TabsTrigger>
              <TabsTrigger value="categories" className="gap-2">
                <FolderTree className="h-4 w-4" />
                Categories
              </TabsTrigger>
              <TabsTrigger value="customization" className="gap-2">
                <Sliders className="h-4 w-4" />
                Customization
              </TabsTrigger>
            </TabsList>

            <TabsContent value="items" className="mt-6">
              <MenuItemsTab franchiseId={franchiseId} />
            </TabsContent>

            <TabsContent value="categories" className="mt-6">
              <CategoriesTab />
            </TabsContent>

            <TabsContent value="customization" className="mt-6">
              <CustomizationTab franchiseId={franchiseId} />
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
