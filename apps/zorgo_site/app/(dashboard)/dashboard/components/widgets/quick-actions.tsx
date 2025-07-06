"use client";

import { Button } from "@/components/ui/button";
import { Plus, FileText, Users, Settings, Download, Send } from "lucide-react";
import { cn } from "@/lib/utils";

interface QuickActionsProps {
  config: {
    title?: string;
    buttonCount?: number;
    orientation?: "horizontal" | "vertical";
    actions?: Action[];
  };
}

interface Action {
  id: string;
  label: string;
  icon: string;
  color?: string;
  onClick?: () => void;
}

const ICON_MAP: Record<string, React.ReactNode> = {
  Plus: <Plus className="h-4 w-4" />,
  FileText: <FileText className="h-4 w-4" />,
  Users: <Users className="h-4 w-4" />,
  Settings: <Settings className="h-4 w-4" />,
  Download: <Download className="h-4 w-4" />,
  Send: <Send className="h-4 w-4" />,
};

const DEFAULT_ACTIONS: Action[] = [
  { id: "1", label: "New Project", icon: "Plus", color: "purple" },
  { id: "2", label: "Create Report", icon: "FileText", color: "blue" },
  { id: "3", label: "Invite Team", icon: "Users", color: "green" },
];

export function QuickActions({ config }: QuickActionsProps) {
  const {
    title = "Quick Actions",
    buttonCount = 3,
    orientation = "horizontal",
    actions = DEFAULT_ACTIONS.slice(0, buttonCount),
  } = config;

  const handleAction = (action: Action) => {
    if (action.onClick) {
      action.onClick();
    } else {
      console.log(`Action clicked: ${action.label}`);
    }
  };

  const getButtonStyles = (color?: string) => {
    switch (color) {
      case "purple":
        return "bg-purple-600 hover:bg-purple-700 text-white";
      case "blue":
        return "bg-blue-600 hover:bg-blue-700 text-white";
      case "green":
        return "bg-green-600 hover:bg-green-700 text-white";
      case "red":
        return "bg-red-600 hover:bg-red-700 text-white";
      default:
        return "bg-purple-600 hover:bg-purple-700 text-white";
    }
  };

  return (
    <div className="flex flex-col h-full">
      <h3 className="text-sm font-semibold mb-3">{title}</h3>
      <div
        className={cn(
          "flex gap-2 flex-1 items-center",
          orientation === "vertical" ? "flex-col" : "flex-row flex-wrap"
        )}
      >
        {actions.map((action) => (
          <Button
            key={action.id}
            onClick={() => handleAction(action)}
            className={cn(
              "flex items-center gap-2",
              orientation === "vertical" ? "w-full" : "flex-1",
              getButtonStyles(action.color)
            )}
            size={orientation === "vertical" ? "default" : "sm"}
          >
            {ICON_MAP[action.icon] || <Plus className="h-4 w-4" />}
            <span className="truncate">{action.label}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
