"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
    Receipt,
    Building2,
    Package,
    ChefHat,
    HomeIcon,
    Star,
    LeafyGreen,
    Bot,
    TabletSmartphone,
    MenuIcon,
    XIcon,
} from "lucide-react";
import Image from "next/image";
import { Button } from "@headlessui/react";
import { FranchiseSelector } from "./FranchiseSelector";
import { LocationSelector } from "./LocationSelector";
import { twMerge } from "tailwind-merge";
import DashboardLoading from "@/app/(dashboard)/loading";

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
        title: "Ingredients",
        icon: LeafyGreen,
        route: "/ingredients",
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
        title: "Devices",
        icon: TabletSmartphone,
        route: "/devices",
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
    const [mobileExpanded, setMobileExpanded] = useState(false);
    const [franchiseSelectOpen, setFranchiseSelectOpen] = useState(false);
    const [locationSelectOpen, setLocationSelectOpen] = useState(false);
    const [isRouteLoading, setIsRouteLoading] = useState(false);
    const router = useRouter();
    const pathname = usePathname();

    //gets selected tab from the url "/dashboard", "/receipts", "/menu"
    const selectedTab = pathname.split("/")[1];
    const setSelectedTab = (tab: string) => {
        if (pathname === tab || pathname.startsWith(`${tab}/`)) {
            return;
        }
        setIsRouteLoading(true);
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
        setIsRouteLoading(false);
    }, [pathname]);

    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 768px)");
        const handler = (event: MediaQueryListEvent) =>
            setIsMobile(event.matches);
        setIsMobile(mediaQuery.matches);
        mediaQuery.addEventListener("change", handler);
        return () => mediaQuery.removeEventListener("change", handler);
    }, []);

    const isExpanded =
        isPinned ||
        (isHovered && !isMobile) ||
        (!isMobile && (franchiseSelectOpen || locationSelectOpen));
    const activeItem = menuItems.find((item) =>
        pathname ? pathname.startsWith(item.route) : false,
    );

    return (
        <div className="flex min-h-screen w-full overflow-x-hidden">
            {isRouteLoading ? <DashboardLoading /> : null}
            {/* Sidebar, hidden on mobile*/}
            <div
                className="fixed bg-darkerBg left-0 top-0 shadow-lg transition-all duration-200 z-50 flex flex-col h-screen border-r border-faintWhite hidden lg:flex"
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
                                    className={`w-full flex items-center px-3 py-4 transition-colors group relative text-white ${isActive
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
                                        className={`ml-3 font-medium text-sm whitespace-nowrap transition-opacity ${isExpanded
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

                {/* Menu Items */}
                <div
                    className="flex flex-1 min-h-0 flex-col overflow-y-auto"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setIsPinned((prev) => !prev);
                        }
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={
                        isPinned ? "Collapse sidebar" : "Expand sidebar"
                    }
                    onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                            setIsPinned((prev) => !prev);
                        }
                    }}
                >
                    {menuItems.map((item) => {
                        const IconComponent = item.icon;
                        const isActive =
                            pathname === item.route ||
                            pathname.startsWith(item.route + "/");

                        return (
                            <button
                                key={item.route}
                                onClick={() => setSelectedTab(item.route)}
                                className={`w-full flex items-center px-3 py-4 transition-colors group relative text-white flex-shrink-0 ${isActive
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
                                    className={`ml-3 font-medium text-sm whitespace-nowrap transition-opacity ${isExpanded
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

                {/* Location + Franchise selectors - bottom of sidebar */}
                <div className="flex flex-col gap-1.5 border-t border-faintWhite pt-3 pb-3 flex-shrink-0">
                    <LocationSelector
                        isExpanded={isExpanded}
                        shellOpen={mobileExpanded}
                        onOpenChange={setLocationSelectOpen}
                    />
                    <FranchiseSelector
                        isExpanded={isExpanded}
                        onOpenChange={setFranchiseSelectOpen}
                    />
                </div>
            </div>

            {/* Mobile menu */}
            <div
                className={twMerge(
                    "fixed bottom-0 left-0 right-0 bg-darkerBg w-full h-full z-50 flex min-h-0 flex-col transition-all duration-200 lg:hidden",
                    mobileExpanded ? "translate-y-0" : "translate-y-full",
                )}
            >
                <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
                    {menuItems.map((item) => {
                        const IconComponent = item.icon;
                        const isActive =
                            pathname === item.route ||
                            pathname.startsWith(item.route + "/");

                        return (
                            <button
                                key={item.route}
                                onClick={() => {
                                    setSelectedTab(item.route);
                                    setMobileExpanded(false);
                                }}
                                className={`w-full flex items-center px-3 py-4 transition-colors group relative text-white ${isActive ? "bg-lighterBg" : ""
                                    }`}
                            >
                                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0">
                                    <IconComponent
                                        size={20}
                                        aria-hidden="true"
                                        className={isActive ? "" : "opacity-50"}
                                    />
                                </div>

                                <span
                                    className={`ml-3 font-medium text-sm whitespace-nowrap transition-opacity ${isActive ? "opacity-100" : "opacity-50"
                                        } `}
                                >
                                    {item.title}
                                </span>
                            </button>
                        );
                    })}
                </div>
                <div className="flex flex-col gap-2 border-t border-faintWhite pt-3 pb-6">
                    <LocationSelector
                        isExpanded={true}
                        shellOpen={mobileExpanded}
                        onOpenChange={setLocationSelectOpen}
                    />
                    <FranchiseSelector
                        isExpanded={true}
                        shellOpen={mobileExpanded}
                        onOpenChange={setFranchiseSelectOpen}
                    />
                </div>
            </div>
            {/* Mobile menu toggle button */}
            <button
                className="fixed bottom-4 right-4 z-[70] bg-darkerBg w-12 h-12 rounded-full flex items-center justify-center border border-faintWhite lg:hidden "
                onClick={() => setMobileExpanded(!mobileExpanded)}
            >
                {mobileExpanded ? (
                    <XIcon className="w-8 h-8 text-white" />
                ) : (
                    <MenuIcon className="w-8 h-8 text-white" />
                )}
            </button>
            {/* Main Content */}
            <div className="flex-1 min-w-0 w-full lg:ml-[60px]">{children}</div>
        </div>
    );
}
