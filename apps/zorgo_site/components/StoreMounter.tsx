"use client";
import { useEffect } from "react";
import { MenuStore } from "@zorgo";

export function StoreMounter() {
  useEffect(() => {
    MenuStore.getState().start();
  }, []);
  return null;
}
