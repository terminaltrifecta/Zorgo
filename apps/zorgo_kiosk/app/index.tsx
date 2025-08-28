import React, { useEffect } from "react";
import { View, ActivityIndicator, Text } from "react-native";
import { useAppStore } from "./store/useAppStore";
import LoginPage from "./pages/loginPage";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSegments, useRouter } from "expo-router";

const RootIndexPage = () => {
  const router = useRouter();
  const segments = useSegments();
  const { loginStatus, currentSession, franchiseId, initializeAuth } = useAppStore();
  
  // Auth state
  const hasValidSession = !!currentSession?.user?.id;
  const hasLocation = !!franchiseId;
  
  // Page protection requirements
  const protectedPages = ['kiosk', 'payment', 'phoneLookup', 'checkout', 'orderComplete'];
  const locationRequiredPages = [...protectedPages];
  const loginRequiredPages = [...protectedPages, 'locationSelect'];
  
  // Get current page from segments
  const currentPage = (segments as string[])[1] || null; // segments[0] is 'pages', segments[1] is the actual page

  // Initialize auth on app startup
  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  // Route protection - only redirect when accessing protected pages
  useEffect(() => {
    // Skip during auth initialization
    if (loginStatus === 'pending') return;
    
    // Skip if no current page detected
    if (!currentPage) return;
    
    console.log('[ROUTE GUARD]', {
      currentPage,
      hasValidSession,
      hasLocation,
      loginStatus
    });
    
    // Only redirect when trying to access pages with unmet requirements
    if (loginRequiredPages.includes(currentPage) && !hasValidSession) {
      console.log('[ROUTE GUARD] Redirecting to login - login required for:', currentPage);
      router.replace('/pages/loginPage');
    } else if (locationRequiredPages.includes(currentPage) && hasValidSession && !hasLocation) {
      console.log('[ROUTE GUARD] Redirecting to location select - location required for:', currentPage);
      router.replace('/pages/locationSelect');
    }
    
  }, [currentPage, hasValidSession, hasLocation, loginStatus, router]);

  // Show loading during initialization or pending auth
  if (loginStatus === "pending") {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-neutral-100">
        <ActivityIndicator size="large" className="text-purple-600" />
        <Text className="mt-3 text-lg font-semibold text-neutral-700">
          Loading...
        </Text>
      </SafeAreaView>
    );
  }

  // Route protection handles redirects only when accessing protected pages
  // Default to login page - users can stay here even when logged in
  return <LoginPage />;
};

export default RootIndexPage;
