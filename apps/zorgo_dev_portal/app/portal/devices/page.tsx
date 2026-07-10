"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Tv } from "iconoir-react";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { FilterBar } from "@/components/filter";
import { useFilterStore } from "@/store/FilterStore";
import { useLocationStore } from "@zorgo/universal/store/LocationStore";
import { apiFetch } from "@zorgo/universal/utils/api";
import { getRandomColor, titleCase } from "@zorgo";
import type { PagedResult } from "@zorgo/universal/schemas";
import type { HealthStatus, HealthPlatform } from "@zorgo";
import { statusTone } from "@/components/health/tone";

type Device = {
    device_id: number;
    platform: HealthPlatform | null;
    status: HealthStatus | null;
    last_heartbeat_at: string | null;
    franchise_id: number | null;
    location_id: number | null;
};

const NEUTRAL = "text-white/40 bg-white/5";

export default function DevicesPage() {
    const values = useFilterStore((s) => s.values);
    const franchises = useLocationStore((s) => s.franchises);
    const locations = useLocationStore((s) => s.locations);
    const [allDevices, setAllDevices] = useState<Device[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);
        const params = new URLSearchParams({ page: "1", pageSize: "500" });
        if (values.franchise) params.set("franchiseId", values.franchise);
        if (values.location)  params.set("locationId",  values.location);
        apiFetch(`/devices?${params}`)
            .then((r) => { if (!r.ok) throw new Error(r.statusText); return r.json() as Promise<PagedResult<Device>>; })
            .then((d) => setAllDevices(d.rows))
            .catch(console.error)
            .finally(() => setLoading(false));
    }, [values.franchise, values.location]);

    const devices = useMemo(() => {
        let out = allDevices;
        if (values.platform) out = out.filter((d) => d.platform === values.platform);
        if (values.status) {
            const wanted = values.status.split(",");
            out = out.filter((d) => wanted.includes(d.status ?? "no_data"));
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
            <FilterBar axes={["franchise", "location", "platform", "status"]} />
            <div className="rounded-2xl border border-faintWhite bg-lighterBg overflow-hidden">
                {loading && <p className="p-6 text-sm text-white/40">Loading…</p>}
                {!loading && devices.length === 0 && <p className="p-6 text-sm text-white/40">No devices found.</p>}
                {!loading && devices.length > 0 && (
                    <ul className="divide-y divide-faintWhite">
                        {devices.map((d) => (
                            <DeviceRow
                                key={d.device_id}
                                device={d}
                                // eslint-disable-next-line eqeqeq
                                franchise={values.franchise ? undefined : franchises.find(f => f.franchise_id == d.franchise_id)?.name}
                                // eslint-disable-next-line eqeqeq
                                location={values.location ? undefined : locations.find(l => l.location_id == d.location_id)?.name}
                            />
                        ))}
                    </ul>
                )}
            </div>
        </Page>
    );
}

function Chip({ label, seed }: { label: string; seed: string | null }) {
    const color = seed ? getRandomColor(seed) : null;
    return (
        <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${color ? "" : NEUTRAL}`}
            style={color ? { color, backgroundColor: `${color}1a` } : undefined}
        >
            {label}
        </span>
    );
}

function DeviceRow({ device, franchise, location }: { device: Device; franchise?: string; location?: string }) {
    const lastSeen = device.last_heartbeat_at
        ? formatDistanceToNow(new Date(device.last_heartbeat_at), { addSuffix: true })
        : "never";

    return (
        <li>
            <Link
                href={`/portal/devices/${device.device_id}`}
                className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-white/[0.03]"
            >
                <Chip label={device.platform ? titleCase(device.platform) : "—"} seed={device.platform} />
                {franchise && <Chip label={franchise} seed={franchise} />}
                {location && <Chip label={location} seed={location} />}
                <span className="flex-1 font-mono text-sm text-white/80">Device #{device.device_id}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusTone(device.status)}`}>
                    {device.status ?? "no data"}
                </span>
                <span className="w-32 shrink-0 text-right text-xs tabular-nums text-white/40">{lastSeen}</span>
            </Link>
        </li>
    );
}
