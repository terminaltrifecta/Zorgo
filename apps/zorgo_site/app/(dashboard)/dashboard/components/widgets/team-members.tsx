"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface TeamMembersProps {
  config: {
    title?: string;
    maxDisplay?: number;
    showStatus?: boolean;
    members?: TeamMember[];
  };
}

interface TeamMember {
  id: string;
  name: string;
  avatar?: string;
  role: string;
  status: "online" | "offline" | "busy" | "away";
}

const DEFAULT_MEMBERS: TeamMember[] = [
  {
    id: "1",
    name: "John Doe",
    avatar: "/avatars/01.png",
    role: "Product Manager",
    status: "online",
  },
  {
    id: "2",
    name: "Jane Smith",
    avatar: "/avatars/02.png",
    role: "Designer",
    status: "online",
  },
  {
    id: "3",
    name: "Mike Johnson",
    avatar: "/avatars/03.png",
    role: "Developer",
    status: "busy",
  },
  {
    id: "4",
    name: "Sarah Wilson",
    avatar: "/avatars/04.png",
    role: "Developer",
    status: "away",
  },
  {
    id: "5",
    name: "Tom Brown",
    avatar: "/avatars/05.png",
    role: "QA Engineer",
    status: "offline",
  },
];

export function TeamMembers({ config }: TeamMembersProps) {
  const {
    title = "Team Members",
    maxDisplay = 5,
    showStatus = true,
    members = DEFAULT_MEMBERS,
  } = config;

  const displayMembers = members.slice(0, maxDisplay);
  const remainingCount = members.length - maxDisplay;

  const getStatusColor = (status: TeamMember["status"]) => {
    switch (status) {
      case "online":
        return "bg-green-500";
      case "busy":
        return "bg-red-500";
      case "away":
        return "bg-yellow-500";
      case "offline":
        return "bg-gray-400";
      default:
        return "bg-gray-400";
    }
  };

  const getStatusText = (status: TeamMember["status"]) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  return (
    <div className="flex flex-col h-full">
      <h3 className="text-sm font-semibold mb-3">{title}</h3>

      <div className="flex-1 flex items-center">
        <div className="flex items-center gap-2 flex-wrap">
          <TooltipProvider>
            {displayMembers.map((member) => (
              <Tooltip key={member.id}>
                <TooltipTrigger asChild>
                  <div className="relative group">
                    <Avatar className="h-10 w-10 border-2 border-white hover:scale-110 transition-transform cursor-pointer">
                      <AvatarImage src={member.avatar || ""} alt={member.name} />
                      <AvatarFallback className="bg-purple-100 text-purple-600 text-sm">
                        {member.name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                      </AvatarFallback>
                    </Avatar>
                    {showStatus && (
                      <div
                        className={cn(
                          "absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white",
                          getStatusColor(member.status)
                        )}
                      />
                    )}
                  </div>
                </TooltipTrigger>
                <TooltipContent className="p-3">
                  <div className="space-y-1">
                    <p className="font-medium">{member.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {member.role}
                    </p>
                    {showStatus && (
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-xs",
                          member.status === "online" &&
                            "text-green-600 border-green-600",
                          member.status === "busy" &&
                            "text-red-600 border-red-600",
                          member.status === "away" &&
                            "text-yellow-600 border-yellow-600",
                          member.status === "offline" &&
                            "text-gray-600 border-gray-600"
                        )}
                      >
                        {getStatusText(member.status)}
                      </Badge>
                    )}
                  </div>
                </TooltipContent>
              </Tooltip>
            ))}
          </TooltipProvider>

          {remainingCount > 0 && (
            <div className="h-10 w-10 rounded-full bg-gray-100 flex items-center justify-center text-sm font-medium text-gray-600">
              +{remainingCount}
            </div>
          )}
        </div>

        <div className="ml-auto text-right">
          <p className="text-sm font-medium text-purple-600">
            {members.filter((m) => m.status === "online").length} online
          </p>
          <p className="text-xs text-muted-foreground">
            of {members.length} members
          </p>
        </div>
      </div>
    </div>
  );
}
