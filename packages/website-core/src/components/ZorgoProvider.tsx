import React from "react";
import type { ZorgoConfig } from "@zorgo/universal";
import ZorgoProviderClient from "./ZorgoProviderClient";

export function ZorgoProvider({
  token,
  configProp,
  children,
}: {
  token?: string;
  configProp?: ZorgoConfig;
  children: React.ReactNode;
}) {
  if (!token) throw new Error("ZorgoProvider requires a token");

  return (
    <ZorgoProviderClient token={token} configProp={configProp}>
      {children}
    </ZorgoProviderClient>
  );
}
