import { useEffect } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { supabase } from "./app/supabase/supabase";
import { useAppDispatch } from "./app/redux/store";
import { fetchCurrentSession } from "./app/redux/slices/sessionSlice";
import { ActivityIndicator, View, Text } from "react-native";
import React from "react";

export default function AuthCallback() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams();

  useEffect(() => {
    // Try to fetch session and redirect
    const handleAuth = async () => {
      // Optionally, you can parse tokens from params if present
      await dispatch(fetchCurrentSession({ source: "init" }));
      // Redirect to main page after session is set
      router.replace("/main/kiosk");
    };
    handleAuth();
  }, [dispatch, router]);

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#fff",
      }}
    >
      <ActivityIndicator size="large" color="#6D28D9" />
      <Text style={{ marginTop: 16, fontSize: 18, color: "#6D28D9" }}>
        Signing you in...
      </Text>
    </View>
  );
}
