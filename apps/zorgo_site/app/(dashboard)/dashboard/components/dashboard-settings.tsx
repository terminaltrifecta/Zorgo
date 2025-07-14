"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Settings, RotateCcw, Download, Upload, Grid3x3 } from "lucide-react";
import useDashboardStore from "@/stores/dashboard-store";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "@/hooks/use-toast";

interface DashboardSettingsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DashboardSettings({
  open,
  onOpenChange,
}: DashboardSettingsProps) {
  const { user } = useAuth();
  const { userSettings, updateUserSettings, resetLayout, saveLayoutConfig } =
    useDashboardStore();

  const [localSettings, setLocalSettings] = useState(userSettings);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!user?.id) return;

    setIsSaving(true);
    try {
      await updateUserSettings(user.id, localSettings);
      await saveLayoutConfig(user.id);
      toast({
        title: "Settings saved",
        description: "Your dashboard settings have been updated.",
      });
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error saving settings",
        description:
          "There was a problem saving your settings. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetLayout = () => {
    if (
      confirm(
        "Are you sure you want to reset your dashboard layout? This cannot be undone."
      )
    ) {
      resetLayout();
      toast({
        title: "Layout reset",
        description: "Your dashboard layout has been reset to default.",
      });
    }
  };

  const handleExportLayout = () => {
    const layoutData = {
      settings: userSettings,
      widgets: useDashboardStore.getState().layoutWidgets,
      exportDate: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(layoutData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dashboard-layout-${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: "Layout exported",
      description: "Your dashboard layout has been exported successfully.",
    });
  };

  const handleImportLayout = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const layoutData = JSON.parse(e.target?.result as string);

        // Validate the imported data
        if (!layoutData.settings || !layoutData.widgets) {
          throw new Error("Invalid layout file format");
        }

        // Apply the imported layout
        useDashboardStore.setState({
          userSettings: layoutData.settings,
          layoutWidgets: layoutData.widgets,
        });

        setLocalSettings(layoutData.settings);

        toast({
          title: "Layout imported",
          description: "Your dashboard layout has been imported successfully.",
        });
      } catch (error) {
        toast({
          title: "Import failed",
          description:
            "The file could not be imported. Please check the file format.",
          variant: "destructive",
        });
      }
    };
    reader.readAsText(file);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Dashboard Settings
          </DialogTitle>
          <DialogDescription>
            Customize your dashboard layout and appearance.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Grid Columns */}
          <div className="space-y-3">
            <Label htmlFor="grid-columns" className="flex items-center gap-2">
              <Grid3x3 className="h-4 w-4" />
              Grid Columns: {localSettings.gridColumns}
            </Label>
            <Slider
              id="grid-columns"
              min={2}
              max={12}
              step={1}
              value={[localSettings.gridColumns]}
              onValueChange={([value]) =>
                setLocalSettings({ ...localSettings, gridColumns: value || 2 })
              }
              className="w-full"
            />
            <p className="text-xs text-muted-foreground">
              Adjust the number of columns in your dashboard grid (2-12).
            </p>
          </div>

          <Separator />

          {/* Theme */}
          <div className="space-y-3">
            <Label>Theme</Label>
            <RadioGroup
              value={localSettings.theme}
              onValueChange={(value: "light" | "dark") =>
                setLocalSettings({ ...localSettings, theme: value })
              }
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="light" id="light" />
                <Label htmlFor="light" className="font-normal cursor-pointer">
                  Light
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="dark" id="dark" />
                <Label htmlFor="dark" className="font-normal cursor-pointer">
                  Dark
                </Label>
              </div>
            </RadioGroup>
          </div>

          <Separator />

          {/* Display Options */}
          <div className="space-y-3">
            <Label>Display Options</Label>

            <div className="flex items-center justify-between">
              <Label
                htmlFor="compact-mode"
                className="font-normal cursor-pointer"
              >
                Compact Mode
              </Label>
              <Switch
                id="compact-mode"
                checked={localSettings.compactMode}
                onCheckedChange={(checked) =>
                  setLocalSettings({ ...localSettings, compactMode: checked })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="show-grid" className="font-normal cursor-pointer">
                Show Grid Lines
              </Label>
              <Switch
                id="show-grid"
                checked={localSettings.showGridLines}
                onCheckedChange={(checked) =>
                  setLocalSettings({ ...localSettings, showGridLines: checked })
                }
              />
            </div>
          </div>

          <Separator />

          {/* Layout Management */}
          <div className="space-y-3">
            <Label>Layout Management</Label>

            <div className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={handleResetLayout}
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Reset to Default Layout
              </Button>

              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={handleExportLayout}
              >
                <Download className="h-4 w-4 mr-2" />
                Export Layout
              </Button>

              <div className="relative">
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportLayout}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <Button
                  variant="outline"
                  className="w-full justify-start pointer-events-none"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Import Layout
                </Button>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving}
            className="bg-purple-600 hover:bg-purple-700"
          >
            {isSaving ? "Saving..." : "Save Settings"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
