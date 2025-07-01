"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import { ShiftHeader } from "@/components/shift-management/shift-header";
import PremiumDashboard from "@/components/shift-management/dashboard";

// Type assertion wrapper for React 19
const IconWrapper = ({
  icon: Icon,
  ...props
}: {
  icon: any;
  [key: string]: any;
}) => {
  return <Icon {...props} />;
};

export default function ShiftManagement() {
  const [mounted, setMounted] = useState(false);

  // Authentication guard
  const {
    isAuthenticated,
    isLoading: authLoading,
    user,
    franchiseInfo,
    isReady,
  } = useAuth(true);

  // Set mounted after authentication is ready
  useEffect(() => {
    if (isAuthenticated && franchiseInfo) {
      setMounted(true);
    }
  }, [isAuthenticated, franchiseInfo]);

  if (authLoading || !isReady) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <IconWrapper
            icon={Loader2}
            className="h-8 w-8 animate-spin mx-auto mb-4"
          />
          <p className="text-muted-foreground">
            Initializing authentication...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <IconWrapper
            icon={Loader2}
            className="h-8 w-8 animate-spin mx-auto mb-4"
          />
          <p className="text-muted-foreground">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  if (!franchiseInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <IconWrapper
            icon={Loader2}
            className="h-8 w-8 animate-spin mx-auto mb-4"
          />
          <p className="text-muted-foreground">
            Loading franchise information...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <ShiftHeader />
      <main className="flex-1 p-6">
        <PremiumDashboard />
      </main>
    </div>
  );
}
