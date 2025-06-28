"use client";

import { animatePageIn } from "@/utils/animation";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Disable animations for dashboard-related pages
  const isDashboardPage =
    pathname === "/dashboard" ||
    pathname === "/receipt-settings" ||
    pathname === "/supplier-manage" ||
    pathname === "/menu-management" ||
    pathname === "/inventory-management" ||
    pathname === "/shift-management";

  useEffect(() => {
    if (!isDashboardPage) {
      animatePageIn();
    }
  }, [isDashboardPage]);

  return (
    <div>
      {!isDashboardPage && (
        <>
          <div className="bar min-h-screen z-30 fixed top-0 left-0 w-[10%] bg-zirple-300" />
          <div className="bar min-h-screen z-30 fixed top-0 left-[10%] w-[10%] bg-zirple-300" />
          <div className="bar min-h-screen z-30 fixed top-0 left-[20%] w-[10%] bg-zirple-300" />
          <div className="bar min-h-screen z-30 fixed top-0 left-[30%] w-[10%] bg-zirple-300" />
          <div className="bar min-h-screen z-30 fixed top-0 left-[40%] w-[10%] bg-zirple-300" />
          <div className="bar min-h-screen z-30 fixed top-0 left-[50%] w-[10%] bg-zirple-300" />
          <div className="bar min-h-screen z-30 fixed top-0 left-[60%] w-[10%] bg-zirple-300" />
          <div className="bar min-h-screen z-30 fixed top-0 left-[70%] w-[10%] bg-zirple-300" />
          <div className="bar min-h-screen z-30 fixed top-0 left-[80%] w-[10%] bg-zirple-300" />
          <div className="bar min-h-screen z-30 fixed top-0 left-[90%] w-[10%] bg-zirple-300" />
        </>
      )}
      {children}
    </div>
  );
}
