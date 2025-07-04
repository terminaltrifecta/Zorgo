"use client";

import { useEffect, useMemo, useState } from "react";
import GridLayout, { Layout, ResponsiveProps } from "react-grid-layout";
import { cn } from "@/lib/utils";
import useDashboardStore from "@/stores/dashboard-store";
import { Card } from "@/components/ui/card";
import { X, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WidgetProperties } from "./widget-properties";

// Import widget components
import { MetricCard } from "./widgets/metric-card";
import { ChartWidget } from "./widgets/chart-widget";
import { ProgressBar } from "./widgets/progress-bar";
import { ActivityFeed } from "./widgets/activity-feed";
import { QuickActions } from "./widgets/quick-actions";
import { TimeTracker } from "./widgets/time-tracker";
import { TeamMembers } from "./widgets/team-members";
import { CalendarWidget } from "./widgets/calendar-widget";

// Widget component map
const WIDGET_COMPONENTS: Record<string, React.ComponentType<any>> = {
  ActivityFeed,
  CalendarWidget,
  ChartWidget,
  MetricCard,
  ProgressBar,
  QuickActions,
  TeamMembers,
  TimeTracker,
};

// Import CSS
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";

export function DashboardGrid() {
  const {
    layoutWidgets,
    userSettings,
    isEditMode,
    selectedWidget,
    updateWidgetPosition,
    removeWidgetFromLayout,
    selectWidget,
    setDragging,
  } = useDashboardStore();

  const [mounted, setMounted] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [propertiesWidgetId, setPropertiesWidgetId] = useState<string | null>(
    null
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  // Convert our layout format to react-grid-layout format
  const layout: Layout[] = useMemo(() => {
    return layoutWidgets.map((widget) => ({
      i: widget.i,
      x: widget.x,
      y: widget.y,
      w: widget.w,
      h: widget.h,
      static: !isEditMode || widget.static,
    }));
  }, [layoutWidgets, isEditMode]);

  const handleLayoutChange = (newLayout: Layout[]) => {
    if (!isEditMode) return;

    // Update positions for all widgets
    newLayout.forEach((item) => {
      const widget = layoutWidgets.find((w) => w.i === item.i);
      if (widget && (widget.x !== item.x || widget.y !== item.y)) {
        updateWidgetPosition(item.i, item.x, item.y);
      }
    });
  };

  const handleDragStart = () => {
    setDragging(true);
  };

  const handleDragStop = () => {
    setDragging(false);
  };

  const handleOpenProperties = (widgetId: string) => {
    setPropertiesWidgetId(widgetId);
    setPropertiesOpen(true);
  };

  if (!mounted) {
    return (
      <div className="grid gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-32 bg-gray-100 animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  return (
    <>
      <GridLayout
        className={cn(
          "dashboard-grid",
          isEditMode && "edit-mode",
          userSettings.showGridLines && "show-grid-lines"
        )}
        layout={layout}
        cols={userSettings.gridColumns}
        rowHeight={100}
        width={1200}
        compactType={userSettings.compactMode ? "vertical" : null}
        preventCollision={!userSettings.compactMode}
        isDroppable={isEditMode}
        isDraggable={isEditMode}
        isResizable={false}
        margin={[16, 16]}
        containerPadding={[0, 0]}
        onLayoutChange={handleLayoutChange}
        onDragStart={handleDragStart}
        onDragStop={handleDragStop}
      >
        {layoutWidgets.map((widget) => {
          const WidgetComponent = WIDGET_COMPONENTS[widget.component_key];

          if (!WidgetComponent) {
            return (
              <Card
                key={widget.i}
                className="flex items-center justify-center text-muted-foreground"
              >
                Widget not found: {widget.component_key}
              </Card>
            );
          }

          return (
            <Card
              key={widget.i}
              className={cn(
                "dashboard-widget relative overflow-hidden transition-all duration-200",
                isEditMode &&
                  "cursor-move hover:shadow-lg hover:ring-2 hover:ring-purple-500/20",
                selectedWidget === widget.i &&
                  "ring-2 ring-purple-500 shadow-lg"
              )}
              onClick={() => isEditMode && selectWidget(widget.i)}
            >
              {isEditMode && (
                <div className="absolute top-2 right-2 z-10 flex gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 bg-white/80 hover:bg-white"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenProperties(widget.i);
                    }}
                  >
                    <Settings2 className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 bg-white/80 hover:bg-white hover:text-red-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeWidgetFromLayout(widget.i);
                    }}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              )}
              <div className="h-full w-full p-4">
                <WidgetComponent config={widget.config} />
              </div>
            </Card>
          );
        })}
      </GridLayout>

      <WidgetProperties
        open={propertiesOpen}
        onOpenChange={setPropertiesOpen}
        widgetInstanceId={propertiesWidgetId}
      />
    </>
  );
}

// Add custom styles
const styles = `
  .dashboard-grid.edit-mode .react-grid-item {
    transition: all 200ms ease;
  }

  .dashboard-grid.show-grid-lines {
    background-image: 
      linear-gradient(to right, rgba(124, 58, 237, 0.1) 1px, transparent 1px),
      linear-gradient(to bottom, rgba(124, 58, 237, 0.1) 1px, transparent 1px);
    background-size: 116px 116px; /* (100px row height + 16px margin) */
  }

  .react-grid-item.react-grid-placeholder {
    background: #7C3AED !important;
    opacity: 0.2;
    border-radius: 8px;
  }

  .react-grid-item > .react-resizable-handle {
    display: none;
  }
`;

if (typeof document !== "undefined") {
  const styleSheet = document.createElement("style");
  styleSheet.innerText = styles;
  document.head.appendChild(styleSheet);
}
