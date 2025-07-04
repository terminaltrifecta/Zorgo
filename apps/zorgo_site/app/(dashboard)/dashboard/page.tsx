"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Edit3, Save, Plus, Settings, Loader2 } from "lucide-react";
import { DashboardGrid } from "@/app/(dashboard)/dashboard/components/dashboard-grid";
import { WidgetCatalog } from "@/app/(dashboard)/dashboard/components/widget-catalog";
import { DashboardSettings } from "@/app/(dashboard)/dashboard/components/dashboard-settings";
import useDashboardStore from "@/stores/dashboard-store";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

export default function Dashboard() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth(true);
  const { isEditMode, setEditMode, saveLayoutConfig, init, isLoading, error } =
    useDashboardStore();

  const [showCatalog, setShowCatalog] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Initialize dashboard when user is authenticated
  useEffect(() => {
    if (user?.id && isAuthenticated) {
      init(user.id);
    }
  }, [user?.id, isAuthenticated, init]);

  const handleSave = async () => {
    if (!user?.id) return;

    await saveLayoutConfig(user.id);
    setEditMode(false);
  };

  // Loading state
  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-purple-600" />
          <p className="text-muted-foreground">
            {authLoading
              ? "Checking authentication..."
              : "Loading dashboard..."}
          </p>
        </div>
      </div>
    );
  }

  // Authentication check
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-2">Access Denied</h2>
          <p className="text-muted-foreground">
            Please log in to access your dashboard.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-40">
        <div className="flex items-center justify-between p-6">
          <div className="flex-1 max-w-md">
            <h1 className="text-3xl font-bold text-gray-900">
              Dashboard
            </h1>
            <p className="text-gray-600 mt-1">
              Customize your workspace with drag-and-drop widgets
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search widgets..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 w-64"
              />
            </div>

            <Button
              onClick={() => setShowSettings(true)}
              variant="outline"
              size="icon"
              className="hover:border-purple-500"
            >
              <Settings className="h-4 w-4" />
            </Button>

            {isEditMode ? (
              <div className="flex gap-2">
                <Button
                  onClick={() => setShowCatalog(true)}
                  variant="outline"
                  className="gap-2 hover:border-purple-500"
                >
                  <Plus className="w-4 h-4" />
                  Add Widget
                </Button>
                <Button
                  onClick={handleSave}
                  className="gap-2 bg-purple-600 hover:bg-purple-700"
                >
                  <Save className="w-4 h-4" />
                  Save Layout
                </Button>
              </div>
            ) : (
              <Button
                onClick={() => setEditMode(true)}
                variant="outline"
                className="gap-2 hover:border-purple-500"
              >
                <Edit3 className="w-4 h-4" />
                Edit Layout
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Error Display */}
      {error && (
        <div className="mx-6 mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {/* Dashboard Grid */}
      <div className="flex-1 p-6 overflow-auto">
        <div
          className={cn(
            "transition-all duration-200",
            isEditMode && "ring-2 ring-purple-500/20 rounded-lg p-4"
          )}
        >
          <DashboardGrid />
        </div>
      </div>

      {/* Edit Mode Indicator */}
      {isEditMode && (
        <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-purple-600 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2">
          <div className="h-2 w-2 bg-white rounded-full animate-pulse" />
          <span className="text-sm font-medium">Edit Mode Active</span>
        </div>
      )}

      {/* Widget Catalog Modal */}
      <WidgetCatalog open={showCatalog} onOpenChange={setShowCatalog} />

      {/* Settings Modal */}
      <DashboardSettings open={showSettings} onOpenChange={setShowSettings} />
    </div>
  );
}
