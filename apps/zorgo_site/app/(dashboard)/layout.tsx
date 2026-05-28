"use client";

import Sidebar from "@/components/sidebar";
import Footer from "../footer";
import React from "react";
import { AgentAlertsDialog } from "@/components/AgentAlertsDialog";

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <Sidebar>
            <div className="flex min-h-screen min-w-0 flex-col overflow-x-hidden">
                <AgentAlertsDialog />
                <div className="flex-1 min-w-0 bg-primaryBg p-4 sm:p-6 lg:p-16">
                    {children}
                </div>
                <div className="mt-auto bg-primaryBg px-4 sm:px-6 lg:px-8">
                    <Footer />
                </div>
            </div>
        </Sidebar>
    );
}
