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
  
  const hasValidSession = !!currentSession?.user?.id;
  const hasLocation = !!franchiseId;
  
  const protectedPages = ['kiosk', 'payment', 'phoneLookup', 'checkout', 'orderComplete'];
  const locationRequiredPages = [...protectedPages];
  const loginRequiredPages = [...protectedPages, 'locationSelect'];
  
  const currentPage = (segments as string[])[1] || null;

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    if (loginStatus === 'pending' || !currentPage) return;
    
    if (loginRequiredPages.includes(currentPage) && !hasValidSession) {
      router.replace('/pages/loginPage');
    } else if (locationRequiredPages.includes(currentPage) && hasValidSession && !hasLocation) {
      router.replace('/pages/locationSelect');
    }
  }, [currentPage, hasValidSession, hasLocation, loginStatus, router]);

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

  return <LoginPage />;
};

export default RootIndexPage;
