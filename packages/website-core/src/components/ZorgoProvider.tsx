import React from "react";
import type { ZorgoConfig } from "@zorgo/universal";
import ZorgoProviderClient from "./ZorgoProviderClient";

export default async function ZorgoProvider({
  apiKey,
  configProp,
  children,
}: {
  apiKey?: string;
  configProp?: ZorgoConfig;
  children: React.ReactNode;
}) {
  const resolvedApiKey = apiKey || process.env.ZORGO_API_KEY;
  if (!resolvedApiKey) throw new Error("ZORGO_API_KEY is not set");

  return (
    <ZorgoProviderClient apiKey={resolvedApiKey} configProp={configProp}>
      {children}
    </ZorgoProviderClient>
  );
}
