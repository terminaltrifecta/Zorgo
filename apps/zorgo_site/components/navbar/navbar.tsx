"use client";
import * as React from "react";
import { useRouter, usePathname } from "next/navigation";
import {
    NavigationMenu,
    NavigationMenuItem,
    NavigationMenuList,
} from "@/components/ui/navigation-menu";
import { Button } from "@/components/ui/button";
import { Button as ButtonIcon } from "@headlessui/react";
import { animatePageOut } from "@/utils/animation";
import {
    Menu as HeadlessMenu,
    MenuButton,
    MenuItem,
    MenuItems,
} from "@headlessui/react";
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from "@/components/ui/sheet";
import { LogOut, UserCircle, LogIn, ChevronDown } from "lucide-react";
import { Menu, Xmark } from "iconoir-react";
import { AuthStore } from "@zorgo";
import { menuItems } from "@/components/sidebar";
import Image from "next/image";
import AuthButtons from "./components/AuthButtons";
import { twMerge } from "tailwind-merge";
import TextLogo from "./components/TextLogo";
import { useState } from "react";

interface PageLinkProps {
    display: string;
    pathname: string;
    onClick?: () => void;
}

const PageLink = ({ display, pathname, onClick }: PageLinkProps) => {
    const router = useRouter();
    const path = usePathname();
    return (
        <button
            className={twMerge(
                "text-white text-md whitespace-nowrap p-1 px-3 rounded-full hover:opacity-100 transition-all duration-200 opacity-50",
                path === pathname && "opacity-100",
            )}
            onClick={() => {
                router.push(pathname);
                onClick?.();
            }}
            type="button"
        >
            {display}
        </button>
    );
};

const ProductDropdown = () => {
    const router = useRouter();
    const path = usePathname();

    const items = React.useMemo(
        () => [
            { label: "POS", href: "/pos" },
            { label: "Kiosk", href: "/kiosk" },
            { label: "Kitchen Display", href: "/kds" },
        ],
        [],
    );

    const isActive = items.some(
        ({ href }) => path === href || path?.startsWith(`${href}/`),
    );

    return (
        <HeadlessMenu>
            <MenuButton
                className={twMerge(
                    "text-white text-md whitespace-nowrap p-1 px-3 rounded-full hover:opacity-100 transition-all duration-200 opacity-50 inline-flex items-center gap-1 outline-none",
                    isActive && "opacity-100",
                )}
            >
                Products
                <ChevronDown className="h-4 w-4 text-white shrink-0" />
            </MenuButton>
            <MenuItems
                anchor="bottom start"
                transition
                className="z-50 mt-2 w-56 rounded-xl bg-primaryBg shadow-lg border border-faintWhite overflow-hidden transition data-[closed]:opacity-0 outline-none"
            >
                {items.map((item) => (
                    <MenuItem key={item.href}>
                        <button
                            onClick={() => router.push(item.href)}
                            className="w-full text-left px-4 py-2 text-sm text-white/90 data-[focus]:bg-white/10 transition-colors"
                            type="button"
                        >
                            {item.label}
                        </button>
                    </MenuItem>
                ))}
            </MenuItems>
        </HeadlessMenu>
    );
};

export default function Navbar() {
    const router = useRouter();
    const path = usePathname();

    const user = AuthStore((state) => state.user);
    const signOut = AuthStore((state) => state.signOut);
    const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);

    // Check if current path starts with any dashboard route
    const isDashboardPage = menuItems.some((item) =>
        path?.startsWith(item.route),
    );

    if (isDashboardPage) {
        return null; // hides the navbar on dashboard pages
    }

    const pages = [
        { display: "Home", path: "/" },
        { display: "POS", path: "/pos" },
        { display: "Kiosk", path: "/kiosk" },
        { display: "Kitchen Display", path: "/kds" },
        { display: "Pricing", path: "/about" },
        { display: "Contact", path: "/contact" },
    ];

    const [mobileExpanded, setMobileExpanded] = useState(false);

    return (
        <>
            {/* Desktop Navbar */}
            <div className="bg-darkerBg sticky top-0 z-50 hidden w-full items-center justify-between p-4 lg:flex lg:flex-nowrap">
                {/* Logo */}
                <TextLogo />
                {/* Nav buttons */}
                <div className="bg-primaryBg rounded-full p-2 border border-faintWhite flex w-fit gap-4">
                    <PageLink display="Home" pathname="/" />
                    <ProductDropdown />
                    <PageLink display="Pricing" pathname="/about" />
                    <PageLink display="Contact" pathname="/contact" />
                    <AuthButtons
                        user={user}
                        signOut={signOut}
                        signInWithGoogle={signInWithGoogle}
                    />
                </div>
            </div>

            {/* Mobile Navbar */}

            <div className="bg-darkerBg sticky top-0 z-50 w-full flex flex-col lg:hidden">
                <div className="justify-between items-center flex p-3">
                    <TextLogo />
                    <button onClick={() => setMobileExpanded(!mobileExpanded)}>
                        {mobileExpanded ? (
                            <Xmark
                                color="white"
                                strokeWidth={2.5}
                                width={30}
                                height={30}
                            />
                        ) : (
                            <Menu
                                color="white"
                                strokeWidth={2.5}
                                width={30}
                                height={30}
                            />
                        )}
                    </button>
                </div>
            </div>
            {/* Expanded Menu */}

            <div
                className={twMerge(
                    "top-0 fixed z-10 bg-darkerBg h-[100vh] w-full flex flex-col items-start gap-8 py-8 px-1 pt-20 transition-all duration-200 lg:hidden",
                    mobileExpanded ? "translate-y-0" : "translate-y-[-110vh]",
                )}
            >
                {pages.map((page) => (
                    <PageLink
                        key={page.display}
                        display={page.display}
                        pathname={page.path}
                        onClick={() => setMobileExpanded(false)}
                    />
                ))}
                <div className="px-3">
                    <AuthButtons
                        user={user}
                        signOut={signOut}
                        signInWithGoogle={signInWithGoogle}
                    />
                </div>
            </div>
        </>
    );
}
