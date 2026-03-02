"use client";

import { HeroUIProvider } from "@heroui/react";
import { ZorgoProvider as ZorgoProviderPackage } from "@zorgo-website-core";
import LoadingSpinner from "./LoadingSpinner/LoadingSpinner";

// Re-export useZorgo for convenience
export { useZorgo } from "@zorgo-website-core";

export default function ZorgoProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const apiKey = process.env.NEXT_PUBLIC_ZORGO_API_KEY || "pk_live_QDZq2plRasGKqIblpfX9ijUwuOB4hLOT";

  return (
    <ZorgoProviderPackage
      franchiseId={11}
      apiKey={"poopoo"}
      loadingComponent={<LoadingSpinner />}
    >
      <HeroUIProvider>{children}</HeroUIProvider>
    </ZorgoProviderPackage>
  );
}
