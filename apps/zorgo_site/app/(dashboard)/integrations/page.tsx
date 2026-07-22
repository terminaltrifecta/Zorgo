"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@headlessui/react";
import { Plug } from "lucide-react";
import { AuthStore, LocationStore } from "@zorgo";
import { apiFetch } from "@zorgo/universal/utils/api";
import { navigateWithLoading } from "@/stores/RouteLoadingStore";

export default function IntegrationsPage() {
    const router = useRouter();
    const user = AuthStore((state) => state.user);
    const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
    const franchiseId = LocationStore((state) => state.franchiseId);

    const [connected, setConnected] = useState<boolean | null>(null);

    useEffect(() => {
        if (!user || !franchiseId) return;
        apiFetch(`/integrations/square/status?franchiseId=${franchiseId}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((s) => setConnected(s ? s.connection != null : null))
            .catch(() => setConnected(null));
    }, [user, franchiseId]);

    if (!user) {
        return (
            <div className="min-h-screen bg-darkerBg text-white flex items-center justify-center p-6">
                <div className="w-full max-w-lg rounded-2xl border border-faintWhite bg-primaryBg p-6 sm:p-8 shadow-lg">
                    <div className="text-2xl font-semibold tracking-tight">
                        Integrations
                    </div>
                    <p className="mt-2 text-white/60">
                        Please log in to manage integrations.
                    </p>
                    <Button
                        onClick={() => signInWithGoogle()}
                        className="mt-6 w-full justify-center rounded-full bg-white px-6 py-3 font-semibold text-primaryBg transition-all hover:opacity-90"
                    >
                        Log in
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
            <div className="flex flex-col gap-2">
                <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                    <Plug className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                    Integrations
                </div>
                <div className="text-white/60">
                    Connect this franchise&apos;s point-of-sale and display systems.
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Button
                    onClick={() =>
                        navigateWithLoading(router, "/integrations/square")
                    }
                    className="flex flex-col gap-3 rounded-2xl bg-lighterBg border-2 border-transparent p-5 sm:p-6 transition-all hover:border-faintWhite hover:-translate-y-[2px] text-left"
                >
                    <div className="flex items-center justify-between">
                        <span className="text-lg sm:text-xl font-semibold">
                            Square
                        </span>
                        <span className="flex items-center gap-2 text-sm text-white/60">
                            <span
                                className={[
                                    "h-2 w-2 rounded-full",
                                    connected === true
                                        ? "bg-green-400"
                                        : connected === false
                                          ? "bg-white/30"
                                          : "bg-white/10",
                                ].join(" ")}
                            />
                            {connected === true
                                ? "Connected"
                                : connected === false
                                  ? "Not connected"
                                  : "—"}
                        </span>
                    </div>
                    <p className="text-white/50">
                        Mirror orders into Square for kitchen display.
                    </p>
                </Button>
            </div>
        </div>
    );
}
