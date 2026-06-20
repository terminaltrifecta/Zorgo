"use client";

import React, { useEffect, useRef, useState } from "react";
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
    TrendingUp,
    UtensilsCrossed,
    LayoutGrid,
    ChevronLeft,
    Hand,
    MapPin,
    Settings,
    Palette,
    CircleDollarSign,
} from "lucide-react";
import Image from "next/image";
import { Button } from "@headlessui/react";
import { FranchiseSelector } from "./FranchiseSelector";
import { LocationSelector } from "./LocationSelector";
import { twMerge } from "tailwind-merge";
import DashboardLoading from "@/app/(dashboard)/loading";
import { AuthStore } from "@zorgo/universal/store/AuthStore";
import { isDeveloperEmail } from "@zorgo/universal/constants";
import { LocationStore } from "@zorgo";
import {
    navigateWithLoading,
    useRouteLoadingStore,
} from "@/stores/RouteLoadingStore";

interface SidebarProps {
    children: React.ReactNode;
}

export const menuItems = [
    {
        title: "Performance",
        icon: CircleDollarSign,
        route: "/performance",
    },
    {
        title: "Menu",
        icon: ChefHat,
        route: "/menu",
    },
    {
        title: "Catering",
        icon: UtensilsCrossed,
        route: "/catering",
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
        title: "Details",
        icon: Palette,
        route: "/franchise-details",
    },
    {
        title: "Devices",
        icon: TabletSmartphone,
        route: "/devices",
    },
    {
        title: "Tables",
        icon: LayoutGrid,
        route: "/tables",
    },
    {
        title: "Receipts",
        icon: Receipt,
        route: "/receipts",
    },
    {
        title: "Sales",
        icon: TrendingUp,
        route: "/sales",
        developerOnly: true,
    },
    {
        title: "Franchises",
        icon: Building2,
        route: "/franchises",
    },
    {
        title: "Locations",
        icon: MapPin,
        route: "/locations",
    },
    {
        title: "Configure Location",
        icon: Settings,
        route: "/configure-location",
    },
];

export default function Sidebar({ children }: SidebarProps) {
    const sidebarRef = useRef<HTMLDivElement>(null);
    const [sidebarWidth, setSidebarWidth] = useState(0);
    const [isMobile, setIsMobile] = useState(false);
    const [mobileExpanded, setMobileExpanded] = useState(false);
    const [franchiseSelectOpen, setFranchiseSelectOpen] = useState(false);
    const [locationSelectOpen, setLocationSelectOpen] = useState(false);
    const isRouteLoading = useRouteLoadingStore((s) => s.isRouteLoading);
    const setRouteLoading = useRouteLoadingStore((s) => s.setRouteLoading);
    const router = useRouter();
    const pathname = usePathname();
    const userEmail = AuthStore((s) => s.user?.email);
    const franchises = LocationStore((state) => state.franchises);
    const franchiseId = LocationStore((state) => state.franchiseId);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const navScope = LocationStore((state) => state.navScope);
    const exitToFranchise = LocationStore((state) => state.exitToFranchise);
    const exitToAccount = LocationStore((state) => state.exitToAccount);
    const visibleMenuItems = menuItems.filter(
        (item) =>
            !("developerOnly" in item && item.developerOnly) ||
            isDeveloperEmail(userEmail),
    );

    //gets selected tab from the url "/performance", "/receipts", "/menu"
    const selectedTab = pathname.split("/")[1];
    const setSelectedTab = (tab: string) => {
        if (pathname === tab || pathname.startsWith(`${tab}/`)) {
            return;
        }
        navigateWithLoading(router, tab);
    };

    // Sync selected tab with current route on mount / route change
    useEffect(() => {
        const activeItem = visibleMenuItems.find(
            (item) => pathname === item.route,
        );
        if (activeItem) {
            setSelectedTab(activeItem.route);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- setSelectedTab is stable (router.push)
    }, [pathname]);

    useEffect(() => {
        setRouteLoading(false);
    }, [pathname, setRouteLoading]);

    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 768px)");
        const handler = (event: MediaQueryListEvent) =>
            setIsMobile(event.matches);
        setIsMobile(mediaQuery.matches);
        mediaQuery.addEventListener("change", handler);
        return () => mediaQuery.removeEventListener("change", handler);
    }, []);

    useEffect(() => {
        const sidebar = sidebarRef.current;
        if (!sidebar) return;

        const desktopQuery = window.matchMedia("(min-width: 1024px)");
        const updateSidebarWidth = () => {
            setSidebarWidth(
                desktopQuery.matches
                    ? sidebar.getBoundingClientRect().width
                    : 0,
            );
        };

        updateSidebarWidth();
        const observer = new ResizeObserver(updateSidebarWidth);
        observer.observe(sidebar);
        desktopQuery.addEventListener("change", updateSidebarWidth);

        return () => {
            observer.disconnect();
            desktopQuery.removeEventListener("change", updateSidebarWidth);
        };
    }, []);

    type SidebarLevel = "Account" | "Franchise" | "Location";
    const sidebarLevel: SidebarLevel =
        navScope === "account"
            ? "Account"
            : navScope === "location"
              ? "Location"
              : "Franchise";
    const sidebarOrganization: Record<SidebarLevel, string[]> = {
        Account: ["Franchises", "Sales"],
        Franchise: [
            "Locations",
            "Details",
            "Performance",
            "|",
            "Menu",
            "Components",
            "Ingredients",
            "|",
            "Promotions",
            "Skills",
            "|",
            "Receipts",
        ],
        Location: [
            "Configure Location",
            "Performance",
            "|",
            "Catering",
            "Devices",
            "Tables",
        ],
    };
    const getMenuItem = (menuItem: string) => {
        return menuItems.find((item) => item.title === menuItem);
    };

    // go back
    let goBackText = "";
    if (sidebarLevel === "Location") {
        goBackText = selectedLocation?.name ?? "Location";
    } else if (sidebarLevel === "Franchise") {
        goBackText =
            franchiseId != null
                ? (franchises?.find((f) => f.franchise_id === franchiseId)
                      ?.name ?? "Franchise")
                : "Franchise";
    } else {
        goBackText = "Zorgo";
    }

    const goBack = () => {
        if (sidebarLevel === "Location") {
            exitToFranchise();
            navigateWithLoading(router, "/locations");
        } else if (sidebarLevel === "Franchise") {
            exitToAccount();
            navigateWithLoading(router, "/franchises");
        } else {
            navigateWithLoading(router, "/");
        }
    };

    return (
        <div className="flex h-screen w-full overflow-hidden">
            {/* Sidebar, hidden on mobile*/}
            <div
                ref={sidebarRef}
                className="fixed bg-darkerBg left-0 top-0 shadow-lg z-50 flex flex-col h-screen hidden lg:flex p-3"
            >
                {/* Logo 

                <Button
                    onClick={() => router.push("/")}
                    className="justify-start flex p-2"
                >
                    <Image
                        src="/branding/zurger-white.png"
                        alt="Zorgo"
                        width={128}
                        height={128}
                        className="aspect-square size-6"
                    />
                </Button>*/}

                <button
                    className="flex items-center gap-1 p-2 pl-0 rounded-sm hover:bg-white/5 transition-all duration-200 mt-5 mb-5"
                    onClick={goBack}
                >
                    <ChevronLeft size={24} aria-hidden="true" />
                    <p className="font-semibold">{goBackText}</p>
                </button>

                {/* Menu Items */}
                <div className="flex flex-1 min-h-0 flex-col overflow-y-auto gap-1">
                    {sidebarOrganization[sidebarLevel].map((item, index) => {
                        // sepearators
                        if (item === "|") {
                            return (
                                <div
                                    key={index}
                                    className="w-full h-px bg-white/15 my-2"
                                ></div>
                            );
                        }
                        // links
                        const menuItem = getMenuItem(item);

                        if (!menuItem) {
                            return null;
                        }
                        if (
                            "developerOnly" in menuItem &&
                            menuItem.developerOnly &&
                            !isDeveloperEmail(userEmail)
                        ) {
                            return null;
                        }
                        const isActive =
                            pathname === menuItem.route ||
                            pathname.startsWith(menuItem.route + "/");
                        const IconComponent = menuItem.icon;
                        return (
                            <button
                                key={index}
                                className={twMerge(
                                    "flex items-center gap-3 p-2 px-3 rounded-sm opacity-50 hover:opacity-100 hover:bg-white/5 transition-all duration-200",
                                    isActive
                                        ? "opacity-100 bg-white/10 hover:bg-white/10"
                                        : "",
                                )}
                                onClick={() => setSelectedTab(menuItem.route)}
                            >
                                <IconComponent size={24} aria-hidden="true" />
                                <p>{item}</p>
                            </button>
                        );
                    })}
                </div>

                {/* Menu Items 
                <div
                    className="flex flex-1 min-h-0 flex-col overflow-y-auto gap-2"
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
                    {visibleMenuItems.map((item) => {
                        const IconComponent = item.icon;
                        const isActive =
                            pathname === item.route ||
                            pathname.startsWith(item.route + "/");

                        return (
                            <button
                                key={item.route}
                                onClick={() => setSelectedTab(item.route)}
                                className={`w-full flex items-center px-3 py-4 transition-colors group relative text-white flex-shrink-0 ${
                                    isActive
                                        ? "bg-lighterBg"
                                        : "hover:bg-lighterBg"
                                }`}
                            >
                                <div className="w-4 h-4 rounded-lg flex items-center justify-center flex-shrink-0">
                                    <IconComponent
                                        size={18}
                                        aria-hidden="true"
                                        className={isActive ? "" : "opacity-50"}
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
                </div>*/}

                {/* Location + Franchise selectors - bottom of sidebar 
                <div className="flex flex-col gap-1.5 border-t border-faintWhite pt-3 pb-3 flex-shrink-0">
                    {/* <LocationSelector
                        isExpanded={isExpanded}
                        shellOpen={mobileExpanded}
                        onOpenChange={setLocationSelectOpen}
                    /> 
                    <FranchiseSelector
                        isExpanded={isExpanded}
                        onOpenChange={setFranchiseSelectOpen}
                    />
                </div>
                */}
            </div>

            {/* Mobile menu */}
            <div
                className={twMerge(
                    "fixed bottom-0 left-0 right-0 bg-darkerBg w-full h-full z-50 flex min-h-0 flex-col transition-all duration-200 lg:hidden",
                    mobileExpanded ? "translate-y-0" : "translate-y-full",
                )}
            >
                <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
                    {visibleMenuItems.map((item) => {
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
                                className={`w-full flex items-center px-3 py-4 transition-colors group relative text-white ${
                                    isActive ? "bg-lighterBg" : ""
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
                                    className={`ml-3 font-medium text-sm whitespace-nowrap transition-opacity ${
                                        isActive ? "opacity-100" : "opacity-50"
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
            <div
                className="relative flex-1 min-h-0 min-w-0 h-full w-full"
                style={{ marginLeft: isMobile ? 0 : sidebarWidth }}
            >
                <div
                    aria-hidden={isRouteLoading}
                    className={twMerge(
                        "h-full min-h-0",
                        isRouteLoading && "invisible",
                    )}
                >
                    {children}
                </div>
                {isRouteLoading ? <DashboardLoading /> : null}
            </div>
        </div>
    );
}
