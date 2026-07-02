"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Tv } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { FilterBar, useFilters, type FilterAxis } from "@/components/filter";
import { apiFetch } from "@zorgo/universal/utils/api";
import type { PagedResult } from "@zorgo/universal/schemas";

type Platform = "pos" | "kiosk" | "kitchen_display";
type Status = "healthy" | "degraded" | "unhealthy" | "offline";

type Device = {
    device_id: number;
    platform: Platform;
    status: Status;
    last_heartbeat_at: string | null;
};

const PLATFORM_STYLE: Record<Platform, { label: string; color: string; bg: string }> = {
    pos:             { label: "POS",   color: "text-blue-400",   bg: "bg-blue-400/10"   },
    kiosk:           { label: "Kiosk", color: "text-purple-400", bg: "bg-purple-400/10" },
    kitchen_display: { label: "KDS",   color: "text-amber-400",  bg: "bg-amber-400/10"  },
};

const STATUS_STYLE: Record<Status, { color: string; bg: string }> = {
    healthy:   { color: "text-green-400", bg: "bg-green-400/10" },
    degraded:  { color: "text-amber-400", bg: "bg-amber-400/10" },
    unhealthy: { color: "text-red-400",   bg: "bg-red-400/10"   },
    offline:   { color: "text-white/40",  bg: "bg-white/5"      },
};

const axes: FilterAxis[] = [
    {
        key: "platform",
        label: "Platform",
        type: "select",
        options: [
            { value: "pos",             label: "POS"   },
            { value: "kiosk",           label: "Kiosk" },
            { value: "kitchen_display", label: "KDS"   },
        ],
    },
    {
        key: "status",
        label: "Status",
        type: "multi",
        options: [
            { value: "healthy",   label: "Healthy"   },
            { value: "degraded",  label: "Degraded"  },
            { value: "unhealthy", label: "Unhealthy" },
            { value: "offline",   label: "Offline"   },
        ],
    },
];

export default function DevicesPage() {
    const filters = useFilters(axes);
    const { values } = filters;
    const [allDevices, setAllDevices] = useState<Device[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        apiFetch("/devices?page=1&pageSize=500")
            .then((r) => r.json() as Promise<PagedResult<Device>>)
            .then((d) => setAllDevices(d.rows))
            .catch(console.error)
            .finally(() => setLoading(false));
    }, []);

    const devices = useMemo(() => {
        let out = allDevices;
        if (values.platform) out = out.filter((d) => d.platform === values.platform);
        if (values.status) {
            const statuses = new Set(values.status.split(",").filter(Boolean));
            out = out.filter((d) => statuses.has(d.status));
        }
        return out;
    }, [allDevices, values.platform, values.status]);

    return (
        <Page>
            <PageHeader
                title="Devices"
                description="POS, kiosk, and KDS devices across all franchises."
                icon={<Tv className="h-8 w-8 sm:h-10 sm:w-10" />}
            />
            <FilterBar axes={axes} filters={filters} />
            <div className="rounded-2xl border border-faintWhite bg-lighterBg overflow-hidden">
                {loading && <p className="p-6 text-sm text-white/40">Loading…</p>}
                {!loading && devices.length === 0 && <p className="p-6 text-sm text-white/40">No devices found.</p>}
                {!loading && devices.length > 0 && (
                    <ul className="divide-y divide-faintWhite">
                        {devices.map((d) => <DeviceRow key={d.device_id} device={d} />)}
                    </ul>
                )}
            </div>
        </Page>
    );
}

function DeviceRow({ device }: { device: Device }) {
    const platform = PLATFORM_STYLE[device.platform] ?? { label: device.platform, color: "text-white/60", bg: "bg-white/5" };
    const status   = STATUS_STYLE[device.status]     ?? { color: "text-white/60", bg: "bg-white/5" };
    const lastSeen = device.last_heartbeat_at
        ? formatDistanceToNow(new Date(device.last_heartbeat_at), { addSuffix: true })
        : "never";

    return (
        <li>
            <Link
                href={`/portal/devices/${device.device_id}`}
                className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-white/[0.03]"
            >
                <span className={`w-14 shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-medium ${platform.color} ${platform.bg}`}>
                    {platform.label}
                </span>
                <span className="flex-1 font-mono text-sm text-white/80">Device #{device.device_id}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${status.color} ${status.bg}`}>
                    {device.status}
                </span>
                <span className="w-32 shrink-0 text-right text-xs tabular-nums text-white/40">{lastSeen}</span>
            </Link>
        </li>
    );
}
