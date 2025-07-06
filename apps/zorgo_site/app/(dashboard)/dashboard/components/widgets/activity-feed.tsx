"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface ActivityFeedProps {
  config: {
    title?: string;
    maxItems?: number;
    showTimestamps?: boolean;
    activities?: Activity[];
  };
}

interface Activity {
  id: string;
  user: {
    name: string;
    avatar?: string;
  };
  action: string;
  timestamp: string;
  type: "success" | "warning" | "info" | "error";
}

const DEFAULT_ACTIVITIES: Activity[] = [
  {
    id: "1",
    user: { name: "John Doe", avatar: "/avatars/01.png" },
    action: "Completed task #1234",
    timestamp: "2 minutes ago",
    type: "success",
  },
  {
    id: "2",
    user: { name: "Jane Smith", avatar: "/avatars/02.png" },
    action: "Updated project timeline",
    timestamp: "15 minutes ago",
    type: "info",
  },
  {
    id: "3",
    user: { name: "Mike Johnson", avatar: "/avatars/03.png" },
    action: "Added new team member",
    timestamp: "1 hour ago",
    type: "success",
  },
  {
    id: "4",
    user: { name: "Sarah Wilson", avatar: "/avatars/04.png" },
    action: "Reported an issue",
    timestamp: "2 hours ago",
    type: "warning",
  },
  {
    id: "5",
    user: { name: "Tom Brown", avatar: "/avatars/05.png" },
    action: "Deployed to production",
    timestamp: "3 hours ago",
    type: "success",
  },
];

export function ActivityFeed({ config }: ActivityFeedProps) {
  const {
    title = "Recent Activity",
    maxItems = 5,
    showTimestamps = true,
    activities = DEFAULT_ACTIVITIES,
  } = config;

  const displayActivities = activities.slice(0, maxItems);

  const getTypeStyles = (type: Activity["type"]) => {
    switch (type) {
      case "success":
        return "bg-green-100 text-green-800 border-green-200";
      case "warning":
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "error":
        return "bg-red-100 text-red-800 border-red-200";
      default:
        return "bg-blue-100 text-blue-800 border-blue-200";
    }
  };

  return (
    <div className="flex flex-col h-full">
      <h3 className="text-sm font-semibold mb-3">{title}</h3>
      <ScrollArea className="flex-1">
        <div className="space-y-3 pr-3">
          {displayActivities.map((activity) => (
            <div
              key={activity.id}
              className="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Avatar className="h-8 w-8 flex-shrink-0">
                <AvatarImage src={activity.user.avatar} />
                <AvatarFallback className="text-xs bg-purple-100 text-purple-600">
                  {activity.user.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate">
                  {activity.user.name}
                </p>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {activity.action}
                </p>
                {showTimestamps && (
                  <div className="flex items-center gap-1 mt-1">
                    <Clock className="h-3 w-3 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">
                      {activity.timestamp}
                    </span>
                  </div>
                )}
              </div>
              <Badge
                variant="outline"
                className={cn(
                  "text-xs flex-shrink-0",
                  getTypeStyles(activity.type)
                )}
              >
                {activity.type}
              </Badge>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
