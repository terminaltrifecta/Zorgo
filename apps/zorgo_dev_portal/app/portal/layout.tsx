"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, TrendingUp, Activity } from "lucide-react";
import { AuthStore } from "@zorgo/universal/store/AuthStore";

const NAV_ITEMS = [
    { title: "Sales", href: "/portal", icon: TrendingUp },
    { title: "Developer Metrics", href: "/portal/developer", icon: Activity },
];

export default function DevPortalLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const router = useRouter();

    const handleSignOut = async () => {
        await AuthStore.getState().signOut();
        router.push("/");
    };

    return (
        <div className="flex min-h-screen flex-col bg-backgroundBlack text-white">
            <header className="sticky top-0 z-40 flex items-center justify-between gap-4 border-b border-white/10 bg-darkerBg px-4 py-3 sm:px-6">
                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                        <Image
                            src="/branding/zurger-white.png"
                            alt="Zorgo"
                            width={96}
                            height={96}
                            className="h-7 w-auto"
                        />
                        <span className="text-sm font-semibold tracking-tight text-white/80">
                            Dev
                        </span>
                    </div>
                    <nav className="flex items-center gap-1">
                        {NAV_ITEMS.map((item) => {
                            const Icon = item.icon;
                            const isActive =
                                item.href === "/portal"
                                    ? pathname === "/portal" || (pathname.startsWith("/portal/") && !pathname.startsWith("/portal/developer"))
                                    : pathname.startsWith(item.href);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                                        isActive
                                            ? "bg-white/10 text-white"
                                            : "text-white/60 hover:bg-white/5 hover:text-white"
                                    }`}
                                >
                                    <Icon size={16} />
                                    <span className="hidden sm:inline">{item.title}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={handleSignOut}
                        className="flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-white/70 transition-colors hover:bg-white/5 hover:text-white"
                    >
                        <LogOut size={16} />
                        <span className="hidden sm:inline">Sign out</span>
                    </button>
                </div>
            </header>

            <main className="flex-1 min-w-0">{children}</main>
        </div>
    );
}
