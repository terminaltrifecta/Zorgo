"use client";

import React, { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { BarChart3, Receipt, Building2, Calendar, Package, ChefHat } from "lucide-react";

interface SidebarProps {
  children: React.ReactNode;
}

const COLLAPSED_WIDTH = 60;
const EXPANDED_WIDTH = 240;

export default function Sidebar({ children }: SidebarProps) {
  const [isHovered, setIsHovered] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  const menuItems = [
    {
      id: "sales-dashboard",
      title: "Sales Dashboard",
      icon: BarChart3,
      route: "/dashboard",
    },
    {
      id: "receipt-settings",
      title: "Receipt Settings",
      icon: Receipt,
      route: "/receipt-settings",
    },
    {
      id: "menu-management",
      title: "Menu Management",
      icon: ChefHat,
      route: "/menu-management",
    },
    {
      id: "supplier-manage",
      title: "Supplier Management",
      icon: Building2,
      route: "/supplier-manage",
    },
    {
      id: "inventory-management",
      title: "Inventory Management",
      icon: Package,
      route: "/inventory-management",
    },
    {
      id: "shift-management",
      title: "Shift Management",
      icon: Calendar,
      route: "/shift-management",
    },
  ];

  const handleMenuPress = (route: string) => {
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
            const isActive = pathname === item.route;

            return (
              <button
                key={item.id}
                onClick={() => handleMenuPress(item.route)}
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
