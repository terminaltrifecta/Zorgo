"use client";

import { useReceiptBuilderStore } from "@/stores/print-store";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";

export function PropertiesInspector() {
  const store = useReceiptBuilderStore();
  const { updateLayoutProperties } = store;
  const selectedLayout = store.getSelectedLayout();
  const selectedComponent = store.getSelectedComponent();

  console.log("Properties Inspector - selectedLayout:", selectedLayout);
  console.log("Properties Inspector - selectedComponent:", selectedComponent);

  if (!selectedLayout || !selectedComponent) {
    return (
      <div className="flex-1 p-6 text-center">
        <div className="w-16 h-16 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="text-2xl">⚙️</span>
        </div>
        <p className="text-[#737272] font-medium">Select a component</p>
        <p className="text-sm text-[#737272]">
          Click any component on the canvas to edit its properties
        </p>
      </div>
    );
  }

  // Merge default properties with custom properties
  const currentProps = {
    ...selectedComponent.default_properties,
    ...selectedLayout.properties,
  };

  const handlePropertyChange = (key: string, value: any) => {
    console.log("Property change:", key, value);
    const newProperties = { ...selectedLayout.properties, [key]: value };
    updateLayoutProperties(selectedLayout.layout_id, newProperties);
  };

  const resetProperty = (key: string) => {
    const newProperties = { ...selectedLayout.properties };
    delete newProperties[key];
    updateLayoutProperties(selectedLayout.layout_id, newProperties);
  };

  const isCustomized = (key: string) => {
    return key in selectedLayout.properties;
  };

  const renderPropertyEditor = (key: string, value: any, defaultValue: any) => {
    const customized = isCustomized(key);

    switch (typeof value) {
      case "boolean":
        return (
          <div key={key} className="space-y-3">
            <div className="flex items-center justify-between">
              <Label
                htmlFor={key}
                className="text-sm font-medium text-[#1e1e1e] capitalize"
              >
                {key.replace(/([A-Z])/g, " $1").trim()}
              </Label>
              {customized && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => resetProperty(key)}
                  className="h-6 w-6 p-0 text-[#6636bf] hover:text-[#5528a0]"
                >
                  <RotateCcw className="w-3 h-3" />
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id={key}
                checked={value}
                onCheckedChange={(checked) =>
                  handlePropertyChange(key, checked)
                }
                className="data-[state=checked]:bg-[#6636bf]"
              />
              {customized && (
                <span className="text-xs text-[#6636bf] font-medium">
                  Modified
                </span>
              )}
            </div>
          </div>
        );

      case "number":
        return (
          <div key={key} className="space-y-2">
            <div className="flex items-center justify-between">
              <Label
                htmlFor={key}
                className="text-sm font-medium text-[#1e1e1e] capitalize"
              >
                {key.replace(/([A-Z])/g, " $1").trim()}
              </Label>
              {customized && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => resetProperty(key)}
                  className="h-6 w-6 p-0 text-[#6636bf] hover:text-[#5528a0]"
                >
                  <RotateCcw className="w-3 h-3" />
                </Button>
              )}
            </div>
            <div className="space-y-1">
              <Input
                id={key}
                type="number"
                value={value}
                onChange={(e) =>
                  handlePropertyChange(
                    key,
                    Number.parseInt(e.target.value) || 0
                  )
                }
                className={`border-gray-200 focus:border-[#6636bf] focus:ring-[#6636bf] ${
                  customized ? "border-[#6636bf] bg-purple-50" : ""
                }`}
              />
              {customized && (
                <p className="text-xs text-[#6636bf]">
                  Default: {defaultValue}
                </p>
              )}
            </div>
          </div>
        );

      case "string":
        if (key === "alignment") {
          return (
            <div key={key} className="space-y-2">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor={key}
                  className="text-sm font-medium text-[#1e1e1e] capitalize"
                >
                  {key.replace(/([A-Z])/g, " $1").trim()}
                </Label>
                {customized && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => resetProperty(key)}
                    className="h-6 w-6 p-0 text-[#6636bf] hover:text-[#5528a0]"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </Button>
                )}
              </div>
              <div className="space-y-1">
                <Select
                  value={value}
                  onValueChange={(val) => handlePropertyChange(key, val)}
                >
                  <SelectTrigger
                    className={`border-gray-200 focus:border-[#6636bf] focus:ring-[#6636bf] ${
                      customized ? "border-[#6636bf] bg-purple-50" : ""
                    }`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="left">Left</SelectItem>
                    <SelectItem value="center">Center</SelectItem>
                    <SelectItem value="right">Right</SelectItem>
                  </SelectContent>
                </Select>
                {customized && (
                  <p className="text-xs text-[#6636bf]">
                    Default: {defaultValue}
                  </p>
                )}
              </div>
            </div>
          );
        }

        if (key === "fontWeight") {
          return (
            <div key={key} className="space-y-2">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor={key}
                  className="text-sm font-medium text-[#1e1e1e] capitalize"
                >
                  Font Weight
                </Label>
                {customized && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => resetProperty(key)}
                    className="h-6 w-6 p-0 text-[#6636bf] hover:text-[#5528a0]"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </Button>
                )}
              </div>
              <div className="space-y-1">
                <Select
                  value={value}
                  onValueChange={(val) => handlePropertyChange(key, val)}
                >
                  <SelectTrigger
                    className={`border-gray-200 focus:border-[#6636bf] focus:ring-[#6636bf] ${
                      customized ? "border-[#6636bf] bg-purple-50" : ""
                    }`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="bold">Bold</SelectItem>
                    <SelectItem value="light">Light</SelectItem>
                  </SelectContent>
                </Select>
                {customized && (
                  <p className="text-xs text-[#6636bf]">
                    Default: {defaultValue}
                  </p>
                )}
              </div>
            </div>
          );
        }

        if (key === "format") {
          return (
            <div key={key} className="space-y-2">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor={key}
                  className="text-sm font-medium text-[#1e1e1e] capitalize"
                >
                  Date/Time Format
                </Label>
                {customized && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => resetProperty(key)}
                    className="h-6 w-6 p-0 text-[#6636bf] hover:text-[#5528a0]"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </Button>
                )}
              </div>
              <div className="space-y-1">
                <Select
                  value={value}
                  onValueChange={(val) => handlePropertyChange(key, val)}
                >
                  <SelectTrigger
                    className={`border-gray-200 focus:border-[#6636bf] focus:ring-[#6636bf] ${
                      customized ? "border-[#6636bf] bg-purple-50" : ""
                    }`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MM/DD/YYYY hh:mm A">
                      MM/DD/YYYY hh:mm A
                    </SelectItem>
                    <SelectItem value="DD/MM/YYYY HH:mm">
                      DD/MM/YYYY HH:mm
                    </SelectItem>
                    <SelectItem value="YYYY-MM-DD HH:mm">
                      YYYY-MM-DD HH:mm
                    </SelectItem>
                    <SelectItem value="MMM DD, YYYY">MMM DD, YYYY</SelectItem>
                  </SelectContent>
                </Select>
                {customized && (
                  <p className="text-xs text-[#6636bf]">
                    Default: {defaultValue}
                  </p>
                )}
              </div>
            </div>
          );
        }

        if (
          key === "text" ||
          (typeof value === "string" && value.length > 50)
        ) {
          return (
            <div key={key} className="space-y-2">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor={key}
                  className="text-sm font-medium text-[#1e1e1e] capitalize"
                >
                  {key.replace(/([A-Z])/g, " $1").trim()}
                </Label>
                {customized && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => resetProperty(key)}
                    className="h-6 w-6 p-0 text-[#6636bf] hover:text-[#5528a0]"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </Button>
                )}
              </div>
              <div className="space-y-1">
                <Textarea
                  id={key}
                  value={value}
                  onChange={(e) => handlePropertyChange(key, e.target.value)}
                  rows={3}
                  className={`border-gray-200 focus:border-[#6636bf] focus:ring-[#6636bf] ${
                    customized ? "border-[#6636bf] bg-purple-50" : ""
                  }`}
                />
                {customized && (
                  <p className="text-xs text-[#6636bf]">
                    Default: {defaultValue}
                  </p>
                )}
              </div>
            </div>
          );
        }

        return (
          <div key={key} className="space-y-2">
            <div className="flex items-center justify-between">
              <Label
                htmlFor={key}
                className="text-sm font-medium text-[#1e1e1e] capitalize"
              >
                {key.replace(/([A-Z])/g, " $1").trim()}
              </Label>
              {customized && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => resetProperty(key)}
                  className="h-6 w-6 p-0 text-[#6636bf] hover:text-[#5528a0]"
                >
                  <RotateCcw className="w-3 h-3" />
                </Button>
              )}
            </div>
            <div className="space-y-1">
              <Input
                id={key}
                value={value}
                onChange={(e) => handlePropertyChange(key, e.target.value)}
                className={`border-gray-200 focus:border-[#6636bf] focus:ring-[#6636bf] ${
                  customized ? "border-[#6636bf] bg-purple-50" : ""
                }`}
              />
              {customized && (
                <p className="text-xs text-[#6636bf]">
                  Default: {defaultValue}
                </p>
              )}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="flex-1 overflow-auto p-4">
      <div className="space-y-6">
        {/* Component Header */}
        <div className="pb-4 border-b border-gray-200">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 bg-gradient-to-br from-[#6636bf]/10 to-violet-100 rounded-lg flex items-center justify-center">
              <span className="text-sm">⚙️</span>
            </div>
            <h3 className="font-semibold text-lg text-[#1e1e1e]">
              {selectedComponent.name}
            </h3>
          </div>
          <p className="text-sm text-[#737272]">
            Type: {selectedComponent.component_type}
          </p>
          <p className="text-xs text-[#737272]">
            Layout ID: {selectedLayout.layout_id}
          </p>
          {Object.keys(selectedLayout.properties).length > 0 && (
            <p className="text-xs text-[#6636bf] font-medium">
              {Object.keys(selectedLayout.properties).length} custom properties
            </p>
          )}
        </div>

        {/* Properties */}
        <div className="space-y-6">
          {Object.entries(currentProps).map(([key, value]) =>
            renderPropertyEditor(
              key,
              value,
              selectedComponent.default_properties[key]
            )
          )}
        </div>

        {/* Reset All Custom Properties */}
        {Object.keys(selectedLayout.properties).length > 0 && (
          <div className="pt-4 border-t border-gray-200">
            <Button
              variant="outline"
              onClick={() =>
                updateLayoutProperties(selectedLayout.layout_id, {})
              }
              className="w-full text-[#6636bf] border-[#6636bf] hover:bg-purple-50"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset All Changes
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
