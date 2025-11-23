"use client";

import { useEffect, createContext, useContext, useState } from "react";
import { HeroUIProvider } from "@heroui/react";
import { initializeZorgo, Zorgo } from "@zorgo/website-core";

const ZorgoContext = createContext<Zorgo | null>(null);

export const useZorgo = () => {
  const context = useContext(ZorgoContext);
  if (!context) {
    throw new Error("useZorgo must be used within a ZorgoProvider");
  }
  return context;
};

export default function ZorgoProvider({ children }: { children: React.ReactNode }) {
  const [zorgoInstance, setZorgoInstance] = useState<Zorgo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const init = async () => {
      try {
        const apiKey = process.env.NEXT_PUBLIC_ZORGO_API_KEY || "";
        
        if (!apiKey) {
          throw new Error("NEXT_PUBLIC_ZORGO_API_KEY is required");
        }

        // Initialize Zorgo - this will validate API key and throw if invalid
        const instance = await initializeZorgo(1, apiKey);
        
        // Initialize menu and locations in parallel
        await Promise.all([
          instance.initMenu(),
          instance.initLocations()
        ]);

        setZorgoInstance(instance);
      } catch (err: any) {
        console.error("Failed to initialize Zorgo:", err);
        setError(err.message || "Failed to initialize Zorgo");
      } finally {
        setLoading(false);
      }
    };

    init();
  }, []);

  if (loading) {
    return <div>Loading Zorgo...</div>;
  }

  if (error) {
    return <div>Error: {error}</div>;
  }

  if (!zorgoInstance) {
    return null;
  }

  return (
    <ZorgoContext.Provider value={zorgoInstance}>
      <HeroUIProvider>{children}</HeroUIProvider>
    </ZorgoContext.Provider>
  );
}


