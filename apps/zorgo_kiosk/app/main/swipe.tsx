import React, { useEffect, useState } from "react";
import { View, ActivityIndicator } from "react-native";
import { router, useRouter } from "expo-router";
import { useAppSelector } from "../redux/hooks";
import { lookupUserByPhone } from "../services/mlApiService";
import TinderSwipe from "../components/TinderSwipe";
import type { User } from "../services/mlApiService";

export default function SwipeScreen() {
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const phoneNumber = workingOrder.customer.phone_number;
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const nav = useRouter();

  useEffect(() => {
    async function init() {
      if (!phoneNumber) {
        console.warn("No customer phone number – returning to kiosk");
        nav.back();
        return;
      }
      const usr = await lookupUserByPhone(phoneNumber.toString());
      if (!usr) {
        console.warn("Customer not found – returning to kiosk");
        nav.back();
        return;
      }
      setUser(usr);
      setLoading(false);
    }
    init();
  }, [phoneNumber]);

  const handleComplete = () => {
    // When swipe session ends, go back to kiosk
    router.back();
  };

  const handleSkip = () => {
    router.back();
  };

  if (loading || !user) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#9333EA" />
      </View>
    );
  }

  return (
    <TinderSwipe user={user} onSwipeComplete={handleComplete} onSkip={handleSkip} />
  );
} 