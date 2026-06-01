"use client";

import Sidebar from "@/components/sidebar";
import Footer from "../footer";
import React from "react";
import { usePathname } from "next/navigation";
import { AgentAlertsDialog } from "@/components/AgentAlertsDialog";

function isDeviceSettingsRoute(pathname: string | null): boolean {
	return !!pathname?.match(/^\/devices\/\d+\/settings\/?$/);
}

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const hideFooter = isDeviceSettingsRoute(pathname);

    return (
        <Sidebar>
            <div className="flex h-full min-w-0 flex-col">
                <AgentAlertsDialog />
                <div className="flex flex-1 overflow-y-auto min-h-0 flex-col min-w-0 bg-primaryBg">
                    <div className="flex flex-1 flex-col p-4 sm:p-6 lg:p-16">
                        {children}
                    </div>
                    {!hideFooter ? (
                        <div className="bg-primaryBg px-4 sm:px-6 lg:px-8">
                            <Footer />
                        </div>
                    ) : null}
                </div>
            </div>
        </Sidebar>
    );
}
