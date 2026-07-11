"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthStore } from "@zorgo/universal/store/AuthStore";
import { apiFetch } from "@zorgo/universal/utils/api";

export default function NoAccessPage() {
    const router = useRouter();
    const [checked, setChecked] = useState(false);

    useEffect(() => {
        apiFetch("/portal/claim-invite", { method: "POST" })
            .then((r) => r.json())
            .then(({ role }) => {
                if (role) router.replace("/portal");
                else setChecked(true);
            })
            .catch(() => setChecked(true));
    }, [router]);

    async function handleSignOut() {
        await AuthStore.getState().signOut();
        router.push("/");
    }

    if (!checked) return null;

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-backgroundBlack text-white gap-4">
            <h1 className="text-xl font-semibold">No portal access</h1>
            <p className="text-white/50 text-sm">Your account hasn't been granted portal access. Contact an admin.</p>
            <button
                onClick={handleSignOut}
                className="mt-2 rounded-lg border border-white/15 px-4 py-2 text-sm text-white/70 hover:bg-white/5 hover:text-white transition-colors"
            >
                Sign out
            </button>
        </div>
    );
}
