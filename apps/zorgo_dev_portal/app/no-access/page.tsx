"use client";

import { useRouter } from "next/navigation";
import { AuthStore } from "@zorgo/universal/store/AuthStore";

export default function NoAccessPage() {
    const router = useRouter();

    async function handleSignOut() {
        await AuthStore.getState().signOut();
        router.push("/");
    }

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
