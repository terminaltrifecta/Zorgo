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
  Star,
  Carrot,
  Cake,
} from "lucide-react";
import Image from "next/image";
import { Button } from "@headlessui/react";
import { FranchiseSelector } from "./FranchiseSelector";

interface SidebarProps {
  children: React.ReactNode;
}

const COLLAPSED_WIDTH = 60;
const EXPANDED_WIDTH = 240;

export const menuItems = [
  {
    title: "Dashboard",
    icon: HomeIcon,
    route: "/dashboard",
  },
  {
    title: "Receipts",
    icon: Receipt,
    route: "/receipts",
  },
  {
    title: "Menu",
    icon: ChefHat,
    route: "/menu",
  },
  {
    title: "Catering",
    icon: Cake,
    route: "/catering",
  },
  {
    title: "Promotions",
    icon: Star,
    route: "/promotions",
  },
  {
    title: "Components",
    icon: Package,
    route: "/components",
  },
  {
    title: "Franchise",
    icon: Building2,
    route: "/franchise",
  },
];

export default function Sidebar({ children }: SidebarProps) {
  const [isHovered, setIsHovered] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  //gets selected tab from the url "/dashboard", "/receipts", "/menu"
  const selectedTab = pathname.split("/")[1];
  const setSelectedTab = (tab: string) => {
    router.push(tab);
  };

  // Sync selected tab with current route on mount / route change
  useEffect(() => {
    const activeItem = menuItems.find((item) => pathname === item.route);
    if (activeItem) {
      setSelectedTab(activeItem.route);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setSelectedTab is stable (router.push)
  }, [pathname]);

  return (
    <div className="flex">
      {/* Persistent Sidebar */}
      <div
        className={`fixed bg-white left-0 shadow-lg transition-all duration-75 z-50 flex flex-col h-screen`}
        style={{
          width: isHovered ? EXPANDED_WIDTH : COLLAPSED_WIDTH,
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Menu Items */}
        <div className="flex flex-col pt-4 gap-12">
          <Button
            onClick={() => router.push("/")}
            className="w-full justify-center flex"
          >
            <Image
              src="/branding/zorgoLogoWhite.png"
              alt="Zorgo"
              width={128}
              height={128}
              className="w-12 h-12"
            />
          </Button>

          <div className="flex flex-col">
            {menuItems.map((item) => {
              const IconComponent = item.icon;
              const isActive = pathname === item.route || pathname.startsWith(item.route + "/");

              return (
                <button
                  key={item.route}
                  onClick={() => setSelectedTab(item.route)}
                  className={`w-full flex items-center px-3 py-4 transition-colors group relative ${isActive
                    ? "bg-zirple-300 text-white"
                    : "text-gray-600 hover:bg-gray-100"
                    }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0`}
                  >
                    <IconComponent
                      size={20}
                      aria-hidden="true"
                      className={isActive ? "text-white" : "text-zirple-200"}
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

				{/* Franchise Selector - Bottom of Sidebar */}
				<FranchiseSelector isExpanded={isHovered} />
			</div>

			{/* Main Content */}
			<div className="flex-1" style={{ marginLeft: COLLAPSED_WIDTH }}>
				{children}
			</div>
		</div>
	);
}
