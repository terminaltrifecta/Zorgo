"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
    Receipt,
    Package,
    ChefHat,
    Star,
    Bot,
    TabletSmartphone,
    MenuIcon,
    XIcon,
    UtensilsCrossed,
    LayoutGrid,
    ChevronLeft,
    Palette,
    CircleDollarSign,
    CookingPot,
    Box,
    ClipboardList,
    Plug,
    User,
} from "lucide-react";
import Image from "next/image";
import { Button } from "@headlessui/react";
import { twMerge } from "tailwind-merge";
import DashboardLoading from "@/app/(dashboard)/loading";
import { AuthStore } from "@zorgo/universal/store/AuthStore";
import { isDeveloperEmail } from "@zorgo/universal/constants";
import { LocationStore } from "@zorgo";
import {
    navigateWithLoading,
    useRouteLoadingStore,
} from "@/stores/RouteLoadingStore";
import { authorize } from "@zorgo/universal/capabilities";
import { pageCapability } from "@/utils/access";
import { openManageUserModal } from "@/components/ModalMounter";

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
        title: "Orders",
        icon: ClipboardList,
        route: "/orders",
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
        title: "Ingredient Inventory",
        icon: Box,
        route: "/ingredient-inventory",
    },
    {
        title: "Batch Prep",
        icon: CookingPot,
        route: "/batch-prep",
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
        title: "Integrations",
        icon: Plug,
        route: "/integrations",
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
        title: "Users",
        icon: User,
        route: "/users",
    }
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
    const user = AuthStore((s) => s.user);
    const userEmail = user?.email;
    const franchises = LocationStore((state) => state.franchises);
    const locations = LocationStore((state) => state.locations);
    const franchiseId = LocationStore((state) => state.franchiseId);
    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const navScope = LocationStore((state) => state.navScope);
    const access = AuthStore((state) => state.access);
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
            "Integrations",
            "Performance",
            "Orders",
            "|",
            "Menu",
            "Components",
            "Catering",
            "|",
            "Promotions",
            "Skills",
            "|",
            "Receipts",
            "Users",
        ],
        Location: [
            "Configure Location",
            "Performance",
            "Orders",
            "|",
            "Ingredient Inventory",
            "Batch Prep",
            "|",
            "Devices",
            "Tables",
        ],
    };
    const getMenuItem = (menuItem: string) => {
        return menuItems.find((item) => item.title === menuItem);
    };

    // A selector screen with one option to select isn't a choice — those pages
    // forward straight through, so a tab pointing at them leads nowhere.
    const hiddenSelectors = new Set([
        ...(franchises.length > 1 ? [] : ["Franchises"]),
        ...(locations.filter(
            (l) => l.franchise_id === franchiseId && l.location_id !== 0,
        ).length > 1
            ? []
            : ["Locations"]),
    ]);

    // Only show tabs the user can actually open — middleware would bounce them
    // off the rest anyway. Separators left stranded by the filter are dropped
    // so a hidden section doesn't leave a double divider behind.
    const visibleEntries = sidebarOrganization[sidebarLevel]
        .filter((title) => {
            if (title === "|") return true;
            if (hiddenSelectors.has(title)) return false;
            const capability = pageCapability(getMenuItem(title)?.route ?? "");
            return !capability || authorize(access, { capability });
        })
        .reduce<string[]>((kept, title) => {
            if (title !== "|" || (kept.length > 0 && kept.at(-1) !== "|"))
                kept.push(title);
            return kept;
        }, []);
    while (visibleEntries.at(-1) === "|") visibleEntries.pop();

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

    // limit size length of goBackText to 25
    if (goBackText.length > 25) {
        goBackText = goBackText.slice(0, 22) + "...";
    }

    // Skip past any level whose selector is hidden — that screen would forward
    // straight back here. Null when every level above is skipped, i.e. there is
    // nowhere left to go up to.
    const backTo =
        sidebarLevel === "Account"
            ? "/"
            : sidebarLevel === "Location" && !hiddenSelectors.has("Locations")
                ? "/locations"
                : hiddenSelectors.has("Franchises")
                    ? null
                    : "/franchises";

    const goBack = () => {
        if (!backTo) return;
        if (backTo === "/locations") exitToFranchise();
        else if (backTo === "/franchises") exitToAccount();
        navigateWithLoading(router, backTo);
    };

    const grant = franchiseId == null ? undefined : access.franchises?.[franchiseId];

    // The same modal a user row opens. It reads the session itself and shows the profile
    // face for the caller, so this only has to say who is being opened.
    const openProfile = () => {
        if (!user) return;
        openManageUserModal({
            user: {
                user_id: user.id,
                email: user.email ?? null,
                name: user.user_metadata?.full_name ?? null,
                avatar_url: user.user_metadata?.avatar_url ?? null,
                invited_at: null,
                email_confirmed_at: user.email_confirmed_at ?? null,
                role: grant?.role ?? null,
                portal_role: access.portalRole ?? null,
                location_ids: grant?.locationIds ?? null,
                overrides: grant?.overrides ?? null,
            },
        });
    };

    // content of the menu, same for desktop and mobile
    const menuContent = (
        <>
            {sidebarLevel === "Account" || !backTo ? (
                <Button
                    onClick={() => router.push("/")}
                    className="flex justify-center items-center gap-3 my-5 mb-8 opacity-75"
                >
                    <Image
                        src="/branding/zurger-white.png"
                        alt="Zorgo"
                        width={128}
                        height={128}
                        className="aspect-square size-6"
                    />
                    <p className="text-white text-lg font-semibold">
                        Dashboard
                    </p>
                </Button>
            ) : (
                <button
                    className="flex items-center gap-1 p-2 pl-0 rounded-sm hover:bg-white/5 transition-all duration-200 my-5"
                    onClick={goBack}
                >
                    <ChevronLeft size={24} aria-hidden="true" />
                    <p className="font-semibold">{goBackText}</p>
                </button>
            )}

            {/* Menu Items */}
            <div className="flex flex-1 min-h-0 flex-col overflow-y-auto gap-1">
                {visibleEntries.map((item, index) => {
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
                            onClick={() => {
                                setMobileExpanded(false);
                                setSelectedTab(menuItem.route);
                            }}
                        >
                            <IconComponent size={24} aria-hidden="true" />
                            <p>{item}</p>
                        </button>
                    );
                })}
            </div>

            {user && (
                <button
                    onClick={() => {
                        setMobileExpanded(false);
                        openProfile();
                    }}
                    className="mt-2 flex items-center gap-3 rounded-sm p-2 px-3 text-left opacity-50 transition-all duration-200 hover:bg-white/5 hover:opacity-100"
                >
                    {user.user_metadata?.avatar_url ? (
                        <img
                            src={user.user_metadata.avatar_url}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="size-6 shrink-0 rounded-full"
                        />
                    ) : (
                        <User size={24} aria-hidden="true" />
                    )}
                    <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm">
                            {user.user_metadata?.full_name ?? userEmail}
                        </span>
                        {grant?.role && (
                            <span className="truncate text-xs capitalize opacity-60">
                                {grant.role}
                            </span>
                        )}
                    </span>
                </button>
            )}
        </>
    );

    return (
        <div className="flex h-screen w-full overflow-hidden">
            {/* Sidebar, hidden on mobile*/}
            <div
                ref={sidebarRef}
                className="fixed bg-darkerBg left-0 top-0 shadow-lg z-50 flex flex-col h-screen hidden lg:flex p-3"
            >
                {menuContent}
            </div>

            {/* Mobile menu */}
            <div
                className={twMerge(
                    "fixed bottom-0 left-0 right-0 bg-darkerBg w-full h-full z-[100] flex min-h-0 flex-col p-[10%] transition-all duration-200 lg:hidden",
                    mobileExpanded ? "translate-y-0" : "translate-y-full",
                )}
            >
                {menuContent}
            </div>
            {/* Mobile menu toggle button */}
            <button
                className="fixed bottom-4 right-4 z-[110] bg-darkerBg w-12 h-12 rounded-full flex items-center justify-center border-2 border-faintWhite lg:hidden "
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
