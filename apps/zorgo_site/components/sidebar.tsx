"use client";

import React, { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  BarChart3,
  Receipt,
  Building2,
  Calendar,
  Package,
  ChefHat,
  HomeIcon,
} from "lucide-react";
import useDashboardStore from "@/stores/dashboard-store";

interface SidebarProps {
  children: React.ReactNode;
}

const COLLAPSED_WIDTH = 60;
const EXPANDED_WIDTH = 240;

export default function Sidebar({ children }: SidebarProps) {
  const [isHovered, setIsHovered] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const setSidebarTab = useDashboardStore((state) => state.setSidebarTab);
  const selectedTab = useDashboardStore((state) => state.sidebarTab);

  const menuItems = [
    {
      id: "dashboard",
      title: "Dashboard",
      icon: HomeIcon,
      route: "/dashboard",
    },
    {
      id: "receipts",
      title: "Receipts",
      icon: Receipt,
      route: "/receipts",
    },
    {
      id: "menu",
      title: "Menu",
      icon: ChefHat,
      route: "/menu",
    },
    // Hidden pages - kept in code but not accessible
    // {
    //   id: "suppliers",
    //   title: "Suppliers",
    //   icon: Building2,
    //   route: "/suppliers",
    // },
    // {
    //   id: "inventory",
    //   title: "Inventory",
    //   icon: Package,
    //   route: "/inventory",
    // },
    // {
    //   id: "shift-management",
    //   title: "Shifts",
    //   icon: Calendar,
    //   route: "/shifts",
    // },
  ];

  // Sync selected tab with current route on mount / route change
  useEffect(() => {
    const activeItem = menuItems.find((item) => pathname === item.route);
    if (activeItem) {
      setSidebarTab(activeItem.id);
    }
  }, [pathname]);

  const handleMenuPress = (route: string, id: string) => {
    setSidebarTab(id);
    router.push(route);
  };

  return (
    <div className="flex">
      {/* Persistent Sidebar */}
      <div
        className={`fixed top-16 left-0 bg-white shadow-lg transition-all duration-200 z-50 flex flex-col`}
        style={{
          width: isHovered ? EXPANDED_WIDTH : COLLAPSED_WIDTH,
          height: "calc(100vh - 4rem)",
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Menu Items */}
        <div className="flex-1 py-4">
          {menuItems.map((item) => {
            const IconComponent = item.icon;
            const isActive = selectedTab
              ? selectedTab === item.id
              : pathname === item.route;

            return (
              <button
                key={item.id}
                onClick={() => handleMenuPress(item.route, item.id)}
                className={`w-full flex items-center px-3 py-4 transition-colors group relative ${
                  isActive
                    ? "bg-[#6636bf] text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0`}
                >
                  <IconComponent
                    size={20}
                    aria-hidden="true"
                    className={isActive ? "text-white" : "text-[#6636bf]"}
                  />
                </div>

                {/* Text appears on hover */}
                <span
                  className={`ml-3 font-medium text-sm whitespace-nowrap transition-opacity ${
                    isHovered ? "opacity-100" : "opacity-0"
                  }`}
                >
                  {item.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1" style={{ marginLeft: COLLAPSED_WIDTH }}>
        {children}
      </div>
    </div>
  );
}
