"use client";
import { useEffect } from "react";
import { AuthStore, MenuStore } from "@zorgo";

export function StoreMounter() {
  useEffect(() => {
    MenuStore.getState().start();
    AuthStore.getState().initializeAuthListener();
  }, []);
  return null;
}
