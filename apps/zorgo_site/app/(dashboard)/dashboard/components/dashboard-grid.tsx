"use client";

import { useEffect, useMemo, useState, useRef } from "react";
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

// Height for each grid row in pixels
const ROW_HEIGHT = 200;

// Utility to get window width (fallback 1200)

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
  const [gridWidth, setGridWidth] = useState<number>(1200);
  const gridRef = useRef<HTMLDivElement>(null);
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [propertiesWidgetId, setPropertiesWidgetId] = useState<string | null>(
    null
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  // Update grid width on resize
  useEffect(() => {
    function handleResize() {
      if (gridRef.current) {
        setGridWidth(gridRef.current.offsetWidth);
      }
    }
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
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

    // Update positions and sizes for all widgets
    newLayout.forEach((item) => {
      const widget = layoutWidgets.find((w) => w.i === item.i);
      if (widget && (widget.x !== item.x || widget.y !== item.y || widget.w !== item.w || widget.h !== item.h)) {
        updateWidgetPosition(item.i, item.x, item.y, item.w, item.h);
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
      <div ref={gridRef} className="w-full max-w-screen-xl mx-auto px-4">
        <GridLayout
          className={cn(
            "dashboard-grid",
            isEditMode && "edit-mode",
            userSettings.showGridLines && "show-grid-lines"
          )}
          draggableCancel=".widget-control"
          layout={layout}
          cols={userSettings.gridColumns}
          rowHeight={ROW_HEIGHT}
          width={gridWidth}
          compactType={userSettings.compactMode ? "vertical" : null}
          preventCollision={!userSettings.compactMode}
          isDroppable={isEditMode}
          isDraggable={isEditMode}
          isResizable={isEditMode}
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
                  "dashboard-widget group relative overflow-hidden transition-all duration-200",
                  isEditMode &&
                    "cursor-move hover:shadow-lg hover:ring-2 hover:ring-purple-500/20",
                  selectedWidget === widget.i &&
                    "ring-2 ring-purple-500 shadow-lg"
                )}
                onClick={() => isEditMode && selectWidget(widget.i)}
              >
                {isEditMode && (
                  <div className="widget-control absolute top-2 right-2 z-50 flex gap-1 p-1 rounded-md bg-white/40 dark:bg-black/30 backdrop-blur-md border border-white/40 dark:border-white/10 shadow-md opacity-0 pointer-events-none transition-opacity group-hover:opacity-100 group-hover:pointer-events-auto">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-6 w-6 bg-transparent hover:bg-white/20"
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
                      className="h-6 w-6 bg-transparent hover:bg-white/20 hover:text-red-600"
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
      </div>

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
    background-size: ${ROW_HEIGHT + 16}px ${ROW_HEIGHT + 16}px; /* row height + margin */
  }

  .react-grid-item.react-grid-placeholder {
    background: #7C3AED !important;
    opacity: 0.2;
    border-radius: 8px;
  }

  .dashboard-grid:not(.edit-mode) .react-grid-item > .react-resizable-handle {
    display: none;
  }

  .dashboard-grid.edit-mode .react-grid-item > .react-resizable-handle {
    background-image: none;
    background-color: rgba(124, 58, 237, 0.3);
    border-radius: 2px;
  }

  .dashboard-grid.edit-mode .react-grid-item > .react-resizable-handle::after {
    border-color: rgba(124, 58, 237, 0.8);
  }
`;

if (typeof document !== "undefined") {
  const styleSheet = document.createElement("style");
  styleSheet.innerText = styles;
  document.head.appendChild(styleSheet);
}
