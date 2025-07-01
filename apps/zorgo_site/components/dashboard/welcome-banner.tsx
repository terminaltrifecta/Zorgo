import { User, Building2 } from "lucide-react";
import type { UserFranchiseInfo } from "@/utils/async-utils";

interface WelcomeBannerProps {
  franchiseInfo: UserFranchiseInfo | null;
  userName?: string;
}

export function WelcomeBanner({ franchiseInfo, userName }: WelcomeBannerProps) {
  if (!franchiseInfo) {
    return null;
  }

  return (
    <div className="flex items-center justify-between mb-8">
      <div className="flex items-center space-x-3">
        <Building2 className="h-8 w-8 text-purple-600" />
        <div>
          <h1 className="text-3xl font-bold text-purple-600">
            Welcome to {franchiseInfo.franchise_name}
          </h1>
          {userName && (
            <p className="text-purple-500 flex items-center space-x-2 mt-1">
              <User className="h-4 w-4" />
              <span>{userName}</span>
            </p>
          )}
        </div>
      </div>
      <div className="text-right">
        <p className="text-purple-600 font-medium">
          Managing {franchiseInfo.user_locations.length} location{franchiseInfo.user_locations.length !== 1 ? 's' : ''}
        </p>
        <p className="text-purple-500 text-sm mt-1">
          {franchiseInfo.user_locations.map(loc => loc.location_name).join(", ")}
        </p>
      </div>
    </div>
  );
} 