"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Search,
  Plus,
  LayoutGrid,
  BarChart3,
  Timer,
  Activity,
  Users,
  Calendar,
  TrendingUp,
  Zap,
} from "lucide-react";
import useDashboardStore from "@/stores/dashboard-store";
import { cn } from "@/lib/utils";

interface WidgetCatalogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Widget icons mapping
const WIDGET_ICONS: Record<string, React.ReactNode> = {
  MetricCard: <TrendingUp className="h-5 w-5" />,
  ChartWidget: <BarChart3 className="h-5 w-5" />,
  ProgressBar: <Activity className="h-5 w-5" />,
  ActivityFeed: <Activity className="h-5 w-5" />,
  QuickActions: <Zap className="h-5 w-5" />,
  TimeTracker: <Timer className="h-5 w-5" />,
  TeamMembers: <Users className="h-5 w-5" />,
  CalendarWidget: <Calendar className="h-5 w-5" />,
};

export function WidgetCatalog({ open, onOpenChange }: WidgetCatalogProps) {
  const { availableWidgets, layoutWidgets, addWidgetToLayout } = useDashboardStore();
  const [searchQuery, setSearchQuery] = useState("");

  // Remove widgets that already exist in the dashboard layout
  const filteredWidgets = (availableWidgets || [])
    .filter((widget) => !layoutWidgets.some((w) => w.widget_id === widget.id))
    .filter(
      (widget) =>
        widget.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        widget.description?.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const handleAddWidget = (widgetId: number) => {
    addWidgetToLayout(widgetId);
    onOpenChange(false);
  };

  // Group widgets by size
  const widgetsBySize = filteredWidgets.reduce(
    (acc, widget) => {
      const sizeKey = `${widget.width}x${widget.height}`;
      if (!acc[sizeKey]) acc[sizeKey] = [];
      acc[sizeKey].push(widget);
      return acc;
    },
    {} as Record<string, typeof filteredWidgets>
  );

  const getSizeLabel = (width: number, height: number) => {
    if (width === 1 && height === 1) return "Small";
    if (width === 2 && height === 2) return "Large";
    if (width === 2 && height === 1) return "Wide";
    if (width === 1 && height === 2) return "Tall";
    return `${width}x${height}`;
  };

  const getSizeDescription = (width: number, height: number) => {
    if (width === 1 && height === 1) return "Perfect for single metrics";
    if (width === 2 && height === 2)
      return "Great for charts and detailed views";
    if (width === 2 && height === 1) return "Ideal for horizontal content";
    if (width === 1 && height === 2) return "Best for vertical lists";
    return "Custom size widget";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[85vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="text-2xl">Widget Catalog</DialogTitle>
          <DialogDescription>
            Browse and add widgets to your dashboard. Widgets will be
            automatically placed in the first available space.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 flex-1 min-h-0">
          {/* Search Bar */}
          <div className="relative flex-shrink-0">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Search widgets..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Widget Grid */}
          <div className="flex-1 overflow-y-auto pr-4">
            <div className="space-y-6 pb-4">
              {Object.entries(widgetsBySize).map(([sizeKey, widgets]) => {
                const dimensions = sizeKey.split("x").map(Number);
                const width = dimensions[0] || 1;
                const height = dimensions[1] || 1;

                return (
                  <div key={sizeKey} className="space-y-3">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-lg">
                        {getSizeLabel(width, height)} Widgets
                      </h3>
                      <Badge variant="secondary" className="ml-auto">
                        {widgets.length} available
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {getSizeDescription(width, height)}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                      {widgets.map((widget) => (
                        <Card
                          key={widget.id}
                          className="group hover:shadow-lg transition-all duration-200 hover:border-purple-500/50 flex flex-col"
                        >
                          <CardHeader className="space-y-2 pb-3">
                            <div className="flex items-start justify-between">
                              <div className="flex items-center gap-2">
                                <div className="p-2 rounded-lg bg-purple-100 text-purple-600 flex-shrink-0">
                                  {WIDGET_ICONS[widget.component_key] || (
                                    <LayoutGrid className="h-5 w-5" />
                                  )}
                                </div>
                                <CardTitle className="text-base leading-tight">
                                  {widget.name}
                                </CardTitle>
                              </div>
                              <Badge
                                variant="outline"
                                className="text-xs flex-shrink-0"
                              >
                                {width}x{height}
                              </Badge>
                            </div>
                            <CardDescription className="text-sm line-clamp-2">
                              {widget.description}
                            </CardDescription>
                          </CardHeader>
                          <CardContent className="flex-1 flex flex-col justify-between pt-0">
                            {/* Widget Preview */}
                            <div className="mb-4">
                              <div
                                className="grid gap-1 p-3 border-2 border-dashed border-gray-200 rounded-md bg-gray-50/30"
                                style={{
                                  gridTemplateColumns: `repeat(${Math.max(width, 2)}, 1fr)`,
                                  gridTemplateRows: `repeat(${Math.max(height, 2)}, 16px)`,
                                }}
                              >
                                {Array.from({
                                  length:
                                    Math.max(width, 2) * Math.max(height, 2),
                                }).map((_, idx) => {
                                  const col = idx % Math.max(width, 2);
                                  const row = Math.floor(
                                    idx / Math.max(width, 2)
                                  );
                                  const isActive = col < width && row < height;

                                  return (
                                    <div
                                      key={idx}
                                      className={cn(
                                        "rounded-sm",
                                        isActive
                                          ? "bg-purple-200"
                                          : "bg-gray-100"
                                      )}
                                    />
                                  );
                                })}
                              </div>
                            </div>

                            <Button
                              className="w-full bg-purple-600 hover:bg-purple-700 text-white"
                              onClick={() => handleAddWidget(widget.id)}
                            >
                              <Plus className="h-4 w-4 mr-2" />
                              Add to Dashboard
                            </Button>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                );
              })}

              {filteredWidgets.length === 0 && (
                <div className="text-center py-12">
                  <p className="text-muted-foreground">
                    No widgets found matching your search.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
