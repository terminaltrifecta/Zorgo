"use client";
import { useEffect } from "react";
import { AuthStore } from "@zorgo";

export function StoreMounter() {
  useEffect(() => {
    AuthStore.getState().initializeAuthListener();
  }, []);
  return null;
}
