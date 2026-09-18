"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@headlessui/react";
import { ChevronLeft } from "lucide-react";
import {
    AuthStore,
    LocationStore,
    type IntegrationConnection,
    type LocationIntegration,
} from "@zorgo";
import { apiFetch } from "@zorgo/universal/utils/api";
import { navigateWithLoading } from "@/stores/RouteLoadingStore";

type Draft = Record<number, { externalLocationId: string; enabled: boolean }>;
type RemoteLocation = { id: string; name: string };

const OAUTH_BANNERS: Record<string, { text: string; ok: boolean }> = {
    ok: { text: "Square connected.", ok: true },
    denied: { text: "Connection was denied.", ok: false },
    expired: { text: "Connection link expired — try again.", ok: false },
    error: { text: "Something went wrong connecting Square.", ok: false },
};

async function unwrap<T>(res: Response): Promise<T> {
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
    return body as T;
}

function SquareIntegrationInner() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const user = AuthStore((state) => state.user);
    const franchiseId = LocationStore((state) => state.franchiseId);
    const allLocations = LocationStore((state) => state.locations);

    const locations = useMemo(
        () =>
            allLocations.filter(
                (l) => l.franchise_id === franchiseId && l.location_id !== 0,
            ),
        [allLocations, franchiseId],
    );

    const [connection, setConnection] = useState<IntegrationConnection | null>(null);
    const [remoteLocations, setRemoteLocations] = useState<RemoteLocation[]>([]);
    const [draft, setDraft] = useState<Draft>({});
    const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    const oauthStatus =
        searchParams.get("connected") === "square"
            ? searchParams.get("status")
            : null;
    const banner = oauthStatus ? OAUTH_BANNERS[oauthStatus] : null;

    const load = useCallback(async () => {
        if (!franchiseId) return;
        setPhase("loading");
        setMessage("");
        try {
            const { connection, mappings } = await unwrap<{
                connection: IntegrationConnection | null;
                mappings: LocationIntegration[];
            }>(await apiFetch(`/integrations/square/status?franchiseId=${franchiseId}`));

            setConnection(connection);
            const d: Draft = {};
            for (const m of mappings) {
                d[m.location_id] = {
                    externalLocationId: m.external_location_id,
                    enabled: m.enabled,
                };
            }
            setDraft(d);
            setPhase("ready");

            if (connection) {
                // Isolated live Square call — a failure here must not break the view.
                unwrap<RemoteLocation[]>(
                    await apiFetch(`/integrations/square/remote-locations?franchiseId=${franchiseId}`),
                )
                    .then(setRemoteLocations)
                    .catch(() =>
                        setMessage("Couldn't load Square locations — the token may need reconnecting."),
                    );
            }
        } catch (e) {
            setPhase("error");
            setMessage(e instanceof Error ? e.message : "Failed to load");
        }
    }, [franchiseId]);

    useEffect(() => {
        if (user) void load();
    }, [user, load]);

    const handleConnect = async () => {
        if (!franchiseId) return;
        try {
            const { url } = await unwrap<{ url: string }>(
                await apiFetch(`/integrations/square/connect?franchiseId=${franchiseId}`),
            );
            window.location.href = url;
        } catch (e) {
            setMessage(e instanceof Error ? e.message : "Failed to start connect");
        }
    };

    const handleDisconnect = async () => {
        if (!franchiseId) return;
        try {
            await unwrap(
                await apiFetch(`/integrations/square?franchiseId=${franchiseId}`, {
                    method: "DELETE",
                }),
            );
            setRemoteLocations([]);
            await load();
        } catch (e) {
            setMessage(e instanceof Error ? e.message : "Failed to disconnect");
        }
    };

    const handleSave = async () => {
        if (!franchiseId) return;
        setSaving(true);
        setMessage("");
        try {
            // Send every row the page knows about, including the ones cleared
            // back to "Not linked" — the server deletes those.
            const mappings = locations
                .map((l) => ({ locationId: l.location_id, row: draft[l.location_id] }))
                .filter((m) => m.row)
                .map((m) => ({
                    locationId: m.locationId,
                    externalLocationId: m.row!.externalLocationId || null,
                    enabled: m.row!.enabled ?? true,
                }));
            await unwrap(
                await apiFetch("/integrations/square/locations", {
                    method: "PUT",
                    body: JSON.stringify({ franchiseId, mappings }),
                }),
            );
            await load();
        } catch (e) {
            setMessage(e instanceof Error ? e.message : "Failed to save");
        } finally {
            setSaving(false);
        }
    };

    const setRow = (locationId: number, patch: Partial<Draft[number]>) =>
        setDraft((prev) => ({
            ...prev,
            [locationId]: {
                externalLocationId: prev[locationId]?.externalLocationId ?? "",
                enabled: prev[locationId]?.enabled ?? true,
                ...patch,
            },
        }));

    if (!user) {
        return (
            <div className="min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
                <div className="text-white/60">Please log in.</div>
            </div>
        );
    }

    if (!franchiseId) {
        return (
            <div className="min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
                <div className="text-white/60">Select a franchise first.</div>
            </div>
        );
    }

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-10">
            <div className="flex flex-col gap-4">
                <button
                    onClick={() => navigateWithLoading(router, "/integrations")}
                    className="flex items-center gap-1 text-white/60 hover:text-white transition-colors w-fit"
                >
                    <ChevronLeft className="h-4 w-4" />
                    Integrations
                </button>
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight">
                    Square
                </div>
                <div className="text-white/60">
                    Orders at enabled locations appear in Square once they&apos;re paid
                    in full. Catering orders appear when you confirm them, scheduled
                    for their requested time.
                </div>
            </div>

            {banner ? (
                <div
                    className={[
                        "rounded-2xl border p-4 text-sm",
                        banner.ok
                            ? "border-green-400/40 bg-green-400/10 text-green-200"
                            : "border-red-400/40 bg-red-400/10 text-red-200",
                    ].join(" ")}
                >
                    {banner.text}
                </div>
            ) : null}

            {message ? (
                <div className="rounded-2xl border border-red-400/40 bg-red-400/10 p-4 text-sm text-red-200">
                    {message}
                </div>
            ) : null}

            {phase === "loading" ? (
                <div className="animate-pulse text-white/60">Loading…</div>
            ) : !connection ? (
                <div className="flex flex-col gap-4 rounded-2xl border border-faintWhite bg-lighterBg/40 p-8">
                    <p className="text-white/70">
                        Connect this franchise&apos;s Square account to start
                        mirroring orders.
                    </p>
                    <Button
                        onClick={handleConnect}
                        className="w-fit rounded-full bg-white px-6 py-3 font-semibold text-primaryBg transition-all hover:opacity-90"
                    >
                        Connect Square
                    </Button>
                </div>
            ) : (
                <>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-faintWhite bg-lighterBg/40 p-5">
                        <div className="flex items-center gap-3">
                            <span className="h-2 w-2 rounded-full bg-green-400" />
                            <span>
                                Connected
                                {connection.external_merchant_id ? (
                                    <span className="text-white/50">
                                        {" "}
                                        · {connection.external_merchant_id}
                                    </span>
                                ) : null}
                            </span>
                        </div>
                        <Button
                            onClick={handleDisconnect}
                            className="w-fit rounded-full border border-faintWhite px-5 py-2 text-sm font-semibold text-white/80 transition-all hover:border-red-400/60 hover:text-red-200"
                        >
                            Disconnect
                        </Button>
                    </div>

                    <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                                Location mapping
                            </h2>
                            <Button
                                onClick={handleSave}
                                disabled={saving}
                                className="rounded-full bg-white px-5 py-2 font-semibold text-primaryBg shadow-lg transition-all hover:opacity-90 disabled:opacity-50"
                            >
                                {saving ? "Saving…" : "Save"}
                            </Button>
                        </div>

                        {locations.length === 0 ? (
                            <div className="rounded-2xl border border-faintWhite bg-lighterBg/40 p-6 text-white/60">
                                No locations under this franchise yet.
                            </div>
                        ) : (
                            <div className="flex flex-col gap-2">
                                {locations.map((loc) => {
                                    const row = draft[loc.location_id];
                                    return (
                                        <div
                                            key={loc.location_id}
                                            className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl bg-lighterBg p-4"
                                        >
                                            <span className="flex-1 capitalize">
                                                {loc.name ?? `Location ${loc.location_id}`}
                                            </span>
                                            <select
                                                value={row?.externalLocationId ?? ""}
                                                onChange={(e) =>
                                                    setRow(loc.location_id, {
                                                        externalLocationId: e.target.value,
                                                    })
                                                }
                                                className="rounded-xl bg-primaryBg border border-faintWhite px-4 py-2 text-white outline-none focus:border-white/70 transition-colors sm:w-64"
                                            >
                                                <option value="">— Not linked —</option>
                                                {remoteLocations.map((rl) => (
                                                    <option key={rl.id} value={rl.id}>
                                                        {rl.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <label className="flex items-center gap-2 text-sm text-white/70">
                                                <input
                                                    type="checkbox"
                                                    checked={row?.enabled ?? false}
                                                    disabled={!row?.externalLocationId}
                                                    onChange={(e) =>
                                                        setRow(loc.location_id, {
                                                            enabled: e.target.checked,
                                                        })
                                                    }
                                                />
                                                Enabled
                                            </label>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}

export default function SquareIntegrationPage() {
    return (
        <Suspense fallback={null}>
            <SquareIntegrationInner />
        </Suspense>
    );
}
