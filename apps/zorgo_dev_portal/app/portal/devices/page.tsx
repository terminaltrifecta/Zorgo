"use client";

import { Tv } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { FilterBar, type FilterAxis } from "@/components/filter";

const axes: FilterAxis[] = [
    {
        key: "franchise",
        label: "Franchise",
        type: "select",
        persist: true,
        options: [
            { value: "1", label: "Fontera Grill" },
            { value: "2", label: "Amigos Street Tacos" },
            { value: "3", label: "Zestia" },
        ],
    },
    {
        key: "location",
        label: "Location",
        type: "select",
        persist: true,
        options: [
            { value: "1", label: "Hayward" },
            { value: "2", label: "Oakland" },
        ],
    },
    {
        key: "source",
        label: "Source",
        type: "select",
        options: [
            { value: "pos", label: "POS" },
            { value: "kiosk", label: "Kiosk" },
            { value: "kds", label: "KDS" },
        ],
    },
    {
        key: "status",
        label: "Status",
        type: "multi",
        options: [
            { value: "healthy", label: "Healthy" },
            { value: "degraded", label: "Degraded" },
            { value: "unhealthy", label: "Unhealthy" },
            { value: "offline", label: "Offline" },
        ],
    },
    { key: "time", label: "Last seen", type: "time" },
    { key: "q", label: "Search", type: "text", placeholder: "device name…" },
];

export default function DevicesPage() {
    return (
        <Page>
            <PageHeader
                title="Devices"
                description="POS, kiosk, and KDS devices across all franchises."
                icon={<Tv className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <FilterBar axes={axes} />
            <div className="rounded-2xl border border-faintWhite bg-lighterBg p-6 text-sm text-white/60">
                Device fleet grid lands here in Pass 4.
            </div>
        </Page>
    );
}
