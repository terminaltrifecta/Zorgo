"use client";

import React, { useEffect, useState } from "react";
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
    Bot,
    UtensilsCrossed,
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
        title: "Menu",
        icon: ChefHat,
        route: "/menu",
    },
    {
        title: "Promotions",
        icon: Star,
        route: "/promotions",
    },
    {
        title: "Skills",
        icon: Bot,
        route: "/skills",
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
    {
        title: "Catering",
        icon: UtensilsCrossed,
        route: "/catering",
    },
    {
        title: "Receipts",
        icon: Receipt,
        route: "/receipts",
    },
];

export default function Sidebar({ children }: SidebarProps) {
    const [isHovered, setIsHovered] = useState(false);
    const [isPinned, setIsPinned] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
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

    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 768px)");
        const handler = (event: MediaQueryListEvent) =>
            setIsMobile(event.matches);
        setIsMobile(mediaQuery.matches);
        mediaQuery.addEventListener("change", handler);
        return () => mediaQuery.removeEventListener("change", handler);
    }, []);

    const isExpanded = isPinned || (isHovered && !isMobile);
    const activeItem = menuItems.find((item) =>
        pathname ? pathname.startsWith(item.route) : false,
    );

    return (
        <div className="flex min-h-screen">
            {/* Sidebar */}
            <div
                className="fixed bg-darkerBg left-0 top-0 shadow-lg transition-all duration-200 z-50 flex flex-col h-screen border-r border-faintWhite"
                style={{
                    width: isExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH,
                }}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
            >
                {/* Menu Items */}
                <div className="flex flex-col pt-4 gap-12">
                    <div className="flex items-center justify-between px-3">
                        <Button
                            onClick={() => router.push("/")}
                            className="w-full justify-center flex"
                        >
                            <Image
                                src="/branding/zurger-white.png"
                                alt="Zorgo"
                                width={128}
                                height={128}
                                className="aspect-square h-8 w-auto"
                            />
                        </Button>
                    </div>

                    <div className="flex flex-col">
                        {menuItems.map((item) => {
                            const IconComponent = item.icon;
                            const isActive =
                                pathname === item.route ||
                                pathname.startsWith(item.route + "/");

                            return (
                                <button
                                    key={item.route}
                                    onClick={() => setSelectedTab(item.route)}
                                    className={`w-full flex items-center px-3 py-4 transition-colors group relative text-white ${
                                        isActive
                                            ? "bg-lighterBg"
                                            : "hover:bg-lighterBg"
                                    }`}
                                >
                                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0">
                                        <IconComponent
                                            size={20}
                                            aria-hidden="true"
                                            className={
                                                isActive ? "" : "opacity-50"
                                            }
                                        />
                                    </div>

                                    <span
                                        className={`ml-3 font-medium text-sm whitespace-nowrap transition-opacity ${
                                            isExpanded
                                                ? isActive
                                                    ? "opacity-100"
                                                    : "opacity-50"
                                                : "opacity-0"
                                        } `}
                                    >
                                        {item.title}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div
                    className="flex-1"
                    onClick={() => setIsPinned((prev) => !prev)}
                    aria-label={
                        isPinned ? "Collapse sidebar" : "Expand sidebar"
                    }
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                            setIsPinned((prev) => !prev);
                        }
                    }}
                />

                {/* Franchise Selector - Bottom of Sidebar */}
                <FranchiseSelector isExpanded={isExpanded} />
            </div>

            {/* Main Content */}
            <div className="flex-1 w-full ml-[60px]">{children}</div>
        </div>
    );
}
