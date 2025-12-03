"use client";

import { HeroUIProvider } from "@heroui/react";
import { ZorgoProvider as ZorgoProviderPackage } from "@zorgo-website-core";

// Re-export useZorgo for convenience
export { useZorgo } from "@zorgo-website-core";

export default function ZorgoProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const apiKey = process.env.NEXT_PUBLIC_ZORGO_API_KEY || "";

  return (
    <ZorgoProviderPackage franchiseId={1} apiKey={apiKey}>
      <HeroUIProvider>{children}</HeroUIProvider>
    </ZorgoProviderPackage>
  );
}
