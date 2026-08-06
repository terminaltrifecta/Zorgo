"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { GraphUp, Activity, LogOut, Bell, Settings } from "iconoir-react";
import { Suspense } from "react";
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { AuthStore } from "@zorgo/universal/store/AuthStore";
import useAgentAlertStore from "@zorgo/universal/store/AgentAlertStore";
import type { AgentAlert } from "@zorgo/universal/store/AgentAlertStore";
import SalesStore from "@zorgo/universal/store/SalesStore";
import { useAccess } from "@zorgo/universal/hooks/useAccess";
import type { PageCapability } from "@zorgo/universal/capabilities";
import { CommandPalette } from "@/components/CommandPalette";
import { useSyncFilters } from "@/hooks/useSyncFilters";
import ToastStore from "@/store/ToastStore";

function FilterSync() { useSyncFilters(); return null; }

// Every tab carries the capability that opens it, so the nav and the middleware agree by
// construction rather than by two lists someone has to keep in step.
const NAV_ITEMS: { title: string; href: string; icon: typeof GraphUp; capability: PageCapability }[] = [
    { title: "Sales", href: "/portal/sales", icon: GraphUp, capability: "portal.page.sales" },
    { title: "Analytics", href: "/portal", icon: Activity, capability: "portal.page.analytics" },
    { title: "Settings", href: "/portal/settings", icon: Settings, capability: "portal.page.settings" },
];

const SUB_NAV_ITEMS: { title: string; href: string; capability: PageCapability }[] = [
    { title: "Overview", href: "/portal", capability: "portal.page.analytics.overview" },
    { title: "Devices", href: "/portal/devices", capability: "portal.page.analytics.devices" },
    { title: "Backend", href: "/portal/backend", capability: "portal.page.analytics.backend" },
    { title: "Website", href: "/portal/website", capability: "portal.page.analytics.website" },
];

// ─── Toaster ──────────────────────────────────────────────────────────────────

function Toaster() {
    const toasts = ToastStore((s) => s.toasts);
    const remove = ToastStore((s) => s.remove);
    return (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
            {toasts.map((t) => {
                const cls = "pointer-events-auto flex flex-col gap-1 rounded-xl bg-white/10 border border-white/20 backdrop-blur px-4 py-3 shadow-lg max-w-xs cursor-pointer hover:bg-white/15 transition-colors";
                const inner = (
                    <>
                        <span className="text-white text-sm font-semibold leading-snug">{t.title}</span>
                        {t.body && <span className="text-white/60 text-xs leading-snug">{t.body}</span>}
                    </>
                );
                return t.href
                    ? <a key={t.id} href={t.href} onClick={() => remove(t.id)} className={cls}>{inner}</a>
                    : <div key={t.id} onClick={() => remove(t.id)} className={cls}>{inner}</div>;
            })}
        </div>
    );
}

// ─── Bell ─────────────────────────────────────────────────────────────────────

function alertLeadHref(alert: AgentAlert): string {
    const leadId = (alert.skill_data as Record<string, unknown>)?.leadId as string | undefined;
    return leadId ? `/portal/sales/${leadId}` : "/portal/sales";
}

function NotificationBell() {
    const alerts = useAgentAlertStore((s) => s.alerts);
    const markSeen = useAgentAlertStore((s) => s.markSeen);
    const prevCountRef = useRef(alerts.length);

    const unread = alerts.filter((a) => a.status === "pending").length;

    useEffect(() => {
        if (alerts.length > prevCountRef.current) {
            const newest = alerts[0];
            if (newest) {
                ToastStore.getState().add(newest.alert_page.title, newest.alert_page.body, alertLeadHref(newest));
            }
        }
        prevCountRef.current = alerts.length;
    }, [alerts]);

    return (
        <>
            <Popover className="relative">
                <PopoverButton className="relative flex items-center justify-center rounded-lg p-2 text-white/60 hover:bg-white/5 hover:text-white transition-colors" aria-label="Notifications">
                    <Bell className="h-4 w-4" />
                    {unread > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-black text-[10px] font-bold leading-none">
                            {unread > 9 ? "9+" : unread}
                        </span>
                    )}
                </PopoverButton>

                <PopoverPanel className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-white/10 bg-darkerBg shadow-2xl overflow-hidden">
                    {({ close }) => (
                        <>
                            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                                <span className="text-sm font-semibold text-white">Notifications</span>
                                {unread > 0 && <span className="text-xs text-white/40">{unread} new</span>}
                            </div>
                            <div className="max-h-80 overflow-y-auto">
                                {alerts.length === 0 ? (
                                    <p className="px-4 py-6 text-center text-white/40 text-sm">No notifications yet</p>
                                ) : (
                                    alerts.slice(0, 10).map((alert) => (
                                        <Link
                                            key={alert.id}
                                            href={alertLeadHref(alert)}
                                            onClick={() => { if (alert.status === "pending") markSeen(alert.id); close(); }}
                                            className="flex flex-col gap-1 px-4 py-3 border-b border-white/5 hover:bg-white/5 transition-colors"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <span className="text-white text-xs font-medium leading-snug">{alert.alert_page.title}</span>
                                                {alert.status === "pending" && <span className="flex-shrink-0 mt-0.5 h-2 w-2 rounded-full bg-white" />}
                                            </div>
                                            <span className="text-white/50 text-xs leading-snug">{alert.alert_page.body}</span>
                                        </Link>
                                    ))
                                )}
                            </div>
                        </>
                    )}
                </PopoverPanel>
            </Popover>
        </>
    );
}

// ─── Layout ───────────────────────────────────────────────────────────────────

export default function DevPortalLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const router = useRouter();
    const { can } = useAccess();

    const handleSignOut = async () => {
        await AuthStore.getState().signOut();
        router.push("/");
    };

    return (
        <div className="flex min-h-screen flex-col bg-backgroundBlack text-white">
            <header className="sticky top-0 z-40 flex flex-col border-b border-white/10 bg-darkerBg">
                {/* Main nav row */}
                <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
                    <div className="flex items-center gap-6">
                        <Image
                            src="/branding/zurger-white.png"
                            alt="Zorgo"
                            width={96}
                            height={96}
                            className="h-7 w-auto"
                        />
                        <nav className="flex items-center gap-1">
                            {NAV_ITEMS.filter((item) => can(item.capability)).map((item) => {
                                const Icon = item.icon;
                                const isActive =
                                    item.href === "/portal"
                                        ? pathname === "/portal" ||
                                          (pathname.startsWith("/portal/") &&
                                              !pathname.startsWith("/portal/sales") &&
                                              !pathname.startsWith("/portal/settings"))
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
                                        <Icon className="h-4 w-4" />
                                        <span className="hidden sm:inline">{item.title}</span>
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>
                    <div className="flex items-center gap-2">
                        <NotificationBell />
                        <button
                            onClick={handleSignOut}
                            className="flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-white/70 transition-colors hover:bg-white/5 hover:text-white"
                        >
                            <LogOut className="h-4 w-4" />
                            <span className="hidden sm:inline">Sign out</span>
                        </button>
                    </div>
                </div>

                {/* Developer sub-nav */}
                {pathname.startsWith("/portal") && !pathname.startsWith("/portal/sales") && !pathname.startsWith("/portal/settings") && (
                    <nav className="flex items-center gap-1 border-t border-white/5 px-4 pb-2 pt-1 sm:px-6">
                        {SUB_NAV_ITEMS.filter((item) => can(item.capability)).map((item) => {
                            const isActive = item.href === "/portal"
                                ? pathname === "/portal"
                                : pathname.startsWith(item.href);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                                        isActive
                                            ? "bg-white/10 text-white"
                                            : "text-white/50 hover:bg-white/5 hover:text-white"
                                    }`}
                                >
                                    {item.title}
                                </Link>
                            );
                        })}
                    </nav>
                )}
            </header>

            <Suspense><FilterSync /></Suspense>
            <CommandPalette />
            <main className="flex-1 min-w-0">{children}</main>
            <Toaster />
        </div>
    );
}
