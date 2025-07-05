"use client";

import React from "react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import useDashboardStore from "@/stores/dashboard-store";
import { Save, RotateCcw, X, Settings2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ScrollArea } from "@/components/ui/scroll-area";

interface WidgetPropertiesProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  widgetInstanceId: string | null;
}

export function WidgetProperties({
  open,
  onOpenChange,
  widgetInstanceId,
}: WidgetPropertiesProps) {
  const { layoutWidgets, availableWidgets, updateWidgetConfig } =
    useDashboardStore();
  const [config, setConfig] = useState<Record<string, any>>({});
  const [originalConfig, setOriginalConfig] = useState<Record<string, any>>({});

  const currentWidget = layoutWidgets.find((w) => w.i === widgetInstanceId);
  const widgetDefinition = availableWidgets.find(
    (w) => w.id === currentWidget?.widget_id
  );

  useEffect(() => {
    if (currentWidget) {
      setConfig({ ...currentWidget.config });
      setOriginalConfig({ ...currentWidget.config });
    }
  }, [currentWidget]);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const handleSave = () => {
    if (widgetInstanceId) {
      updateWidgetConfig(widgetInstanceId, config);
      onOpenChange(false);
    }
  };

  const handleReset = () => {
    if (widgetDefinition) {
      setConfig({ ...widgetDefinition.default_config });
    }
  };

  const handleCancel = () => {
    setConfig({ ...originalConfig });
    onOpenChange(false);
  };

  const updateConfig = (key: string, value: any) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const renderConfigField = (key: string, value: any) => {
    const fieldType = typeof value;

    // Hide certain fields for specific widgets
    if (
      widgetDefinition?.component_key === "MetricCard" &&
      (key === "value" || key === "change" || key === "icon")
    ) {
      return null;
    }

    switch (fieldType) {
      case "boolean":
        return (
          <div className="flex items-center justify-between">
            <Label htmlFor={key} className="text-sm font-medium capitalize">
              {key.replace(/([A-Z])/g, " $1").trim()}
            </Label>
            <Switch
              id={key}
              checked={config[key] || false}
              onCheckedChange={(checked) => updateConfig(key, checked)}
            />
          </div>
        );

      case "number":
        return (
          <div className="space-y-2">
            <Label htmlFor={key} className="text-sm font-medium capitalize">
              {key.replace(/([A-Z])/g, " $1").trim()}
            </Label>
            <Input
              id={key}
              type="number"
              value={config[key] || 0}
              onChange={(e) => updateConfig(key, Number(e.target.value))}
              className="border-gray-200 bg-white focus:ring-purple-500 focus:border-purple-500"
            />
          </div>
        );

      case "string":
        if (
          key.includes("Type") ||
          key.includes("theme") ||
          key.includes("color") ||
          key.includes("orientation") ||
          key === "timeRange"
        ) {
          if (key === "timeFrame") {
            // Hide deprecated field
            return null;
          }
          const options = getSelectOptions(
            key,
            widgetDefinition?.component_key || ""
          );
          return (
            <div className="space-y-2">
              <Label htmlFor={key} className="text-sm font-medium capitalize">
                {key.replace(/([A-Z])/g, " $1").trim()}
              </Label>
              <Select
                value={config[key] || ""}
                onValueChange={(value) => updateConfig(key, value)}
              >
                <SelectTrigger className="border-gray-200 bg-white focus:ring-purple-500 focus:border-purple-500">
                  <SelectValue placeholder={`Select ${key}`} />
                </SelectTrigger>
                <SelectContent>
                  {options.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option.charAt(0).toUpperCase() + option.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          );
        }

        if (key.includes("description") || key.length > 50) {
          return (
            <div className="space-y-2">
              <Label htmlFor={key} className="text-sm font-medium capitalize">
                {key.replace(/([A-Z])/g, " $1").trim()}
              </Label>
              <Textarea
                id={key}
                value={config[key] || ""}
                onChange={(e) => updateConfig(key, e.target.value)}
                rows={3}
                className="border-gray-200 bg-white focus:ring-purple-500 focus:border-purple-500"
              />
            </div>
          );
        }

        return (
          <div className="space-y-2">
            <Label htmlFor={key} className="text-sm font-medium capitalize">
              {key.replace(/([A-Z])/g, " $1").trim()}
            </Label>
            <Input
              id={key}
              value={config[key] || ""}
              onChange={(e) => updateConfig(key, e.target.value)}
              className="border-gray-200 bg-white focus:ring-purple-500 focus:border-purple-500"
            />
          </div>
        );

      default:
        return null;
    }
  };

  const getSelectOptions = (key: string, componentKey: string) => {
    switch (key) {
      case "chartType":
        return ["bar", "line", "pie"];
      case "theme":
        return ["primary", "secondary", "success", "warning", "danger"];
      case "color":
        return ["purple", "blue", "green", "red", "yellow", "orange"];
      case "orientation":
        return ["horizontal", "vertical"];
      case "view":
        return ["month", "week", "day"];
      case "timeRange":
        return ["daily", "weekly", "monthly", "yearly"];
      default:
        return [];
    }
  };

  if (!currentWidget || !widgetDefinition) {
    return null;
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-40"
            onClick={handleCancel}
          />

          {/* Properties Panel */}
          <motion.div
            initial={{ opacity: 0, x: 400 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 400 }}
            className="fixed top-0 right-0 w-96 h-screen z-50 bg-white border-l border-gray-200 shadow-2xl flex flex-col"
          >
            <div className="flex-1 flex flex-col p-6 min-h-0">
              <Card className="bg-transparent border-0 shadow-none flex-1 flex flex-col min-h-0">
                <CardHeader className="text-center pb-4 px-0 flex-shrink-0">
                  <div className="flex items-center justify-between mb-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="bg-purple-600 hover:bg-purple-700 text-white"
                      onClick={() => { /* placeholder future filter icon action */ }}
                    >
                      <Settings2 className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleCancel}
                      className="hover:bg-gray-100"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                  <CardTitle className="text-xl font-bold text-gray-900">
                    {widgetDefinition.name}
                  </CardTitle>
                  <Badge variant="secondary" className="mx-auto">
                    Widget Properties
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-4 px-0 flex-1 flex flex-col min-h-0">
                  <Card className="flex-shrink-0 bg-gray-50 border-gray-200">
                    <CardHeader className="py-2 px-4">
                      <CardTitle className="text-sm font-medium">Widget Info</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-1 px-4 pb-3">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Size:</span>
                        <span>
                          {widgetDefinition.width}x{widgetDefinition.height}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Type:</span>
                        <span>{widgetDefinition.component_key}</span>
                      </div>
                    </CardContent>
                  </Card>

                  <div className="space-y-2 flex-1 flex flex-col min-h-0">
                    <h3 className="text-base font-semibold flex-shrink-0 mb-0 pl-2">
                      Configuration
                    </h3>
                    <ScrollArea className="flex-1 widget-scroll relative z-20">
                      <div className="space-y-3 pb-2 pr-4 pl-2">
                        {Object.entries(config).map(([key, value]) => (
                          <div key={key}>{renderConfigField(key, value)}</div>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Fixed action buttons at bottom */}
            <div className="border-t border-gray-200 p-6 bg-white flex-shrink-0">
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1 border-gray-200 hover:bg-gray-50"
                  onClick={handleReset}
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Reset
                </Button>
                <Button
                  variant="outline"
                  className="flex-1 border-gray-200 hover:bg-gray-50"
                  onClick={handleCancel}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-purple-600 hover:bg-purple-700 text-white shadow-sm"
                  onClick={handleSave}
                >
                  <Save className="h-4 w-4 mr-2" />
                  Save
                </Button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
