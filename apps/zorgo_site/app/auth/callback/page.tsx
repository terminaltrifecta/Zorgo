"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import useAuthStore from "@/stores/auth-store";

export default function AuthCallbackPage() {
  const router = useRouter();
  const session = useAuthStore((state) => state.session);
  const loading = useAuthStore((state) => state.loading);
  const isInitialized = useAuthStore((state) => state.isInitialized);

  useEffect(() => {
    // Only redirect once the auth state is initialized and loading is complete.
    // This ensures the onAuthStateChange listener has had a chance to process the session.
    if (isInitialized && !loading) {
      if (session) {
        // this just takes the person to the dashboard after they login
        router.replace("/dashboard");
      } else {
        // User is not logged in, will redirect home
        router.replace("/");
      }
    }
  }, [session, loading, isInitialized, router]);

  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        height: "100vh",
      }}
    >
      <p>Loading, please wait...</p>
    </div>
  );
}
