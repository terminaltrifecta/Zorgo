"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import Sidebar from "@/components/sidebar";
import { ShiftHeader } from "@/components/shift-management/shift-header";
import PremiumDashboard from "@/components/shift-management/dashboard";

// Type assertion wrapper to fix React 19 compatibility
const IconWrapper = ({ icon: Icon, ...props }: { icon: any; [key: string]: any }) => {
  return <Icon {...props} />
}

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

  // Show loading spinner while auth is loading or not ready
  if (authLoading || !isReady) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <IconWrapper icon={Loader2} className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">
            Initializing authentication...
          </p>
        </div>
      </div>
    );
  }

  // This will trigger redirect to login page via useAuth hook
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <IconWrapper icon={Loader2} className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  // Show loading if franchise info isn't loaded yet
  if (!franchiseInfo) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <IconWrapper icon={Loader2} className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">
            Loading franchise information...
          </p>
        </div>
      </div>
    );
  }

  return (
    <Sidebar>
      <div className="flex min-h-screen w-full flex-col bg-background">
        <ShiftHeader />
        <main className="flex-1 p-6">
          <PremiumDashboard />
        </main>
      </div>
    </Sidebar>
  );
} 