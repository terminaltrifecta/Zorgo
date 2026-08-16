"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthStore, LocationStore } from "@zorgo";
import { navigateWithLoading } from "@/stores/RouteLoadingStore";

import { Button } from "@headlessui/react";
import { Hand } from "lucide-react";

export default function FranchisesPage() {
    const router = useRouter();
    const user = AuthStore((state) => state.user);
    const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
    const franchises = LocationStore((state) => state.franchises);
    const exitToAccount = LocationStore((state) => state.exitToAccount);
    const enterFranchise = LocationStore((state) => state.enterFranchise);

    const [searchQuery, setSearchQuery] = useState("");

    // One franchise is not a choice to make — enter it and move on. This screen
    // only earns its place when there are several to pick between.
    useEffect(() => {
        const [only, ...rest] = franchises;
        if (only && rest.length === 0) {
            enterFranchise(only.franchise_id);
            router.replace("/locations");
            return;
        }
        exitToAccount();
    }, [franchises, enterFranchise, exitToAccount, router]);

    const filteredFranchises = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return franchises;
        return franchises.filter((f) => f.name?.toLowerCase().includes(query));
    }, [franchises, searchQuery]);

    const handleSelectFranchise = (franchiseId: number) => {
        enterFranchise(franchiseId);
        navigateWithLoading(router, "/locations");
    };

    if (!user) {
        return (
            <div className="min-h-screen bg-darkerBg text-white flex items-center justify-center p-6">
                <div className="w-full max-w-lg rounded-2xl border border-faintWhite bg-primaryBg p-6 sm:p-8 shadow-lg">
                    <div className="text-2xl font-semibold tracking-tight">
                        Manage Franchises
                    </div>
                    <p className="mt-2 text-white/60">
                        Please log in to manage your franchises.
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
            <div className="flex justify-between flex-col lg:flex-row gap-4">
                <div className="flex flex-col gap-2">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                        <Hand className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Welcome back
                    </div>
                    <div className="text-white/60">
                        Ready to get to work? Select a franchise to manage.
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                    <div className="relative w-full sm:w-[320px]">
                        <input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search franchises…"
                            className="w-full rounded-full border border-faintWhite bg-primaryBg px-5 py-3 outline-none placeholder:text-white/40 focus:border-white/70 transition-colors"
                        />
                    </div>
                </div>
            </div>

            {filteredFranchises.length === 0 ? (
                <div className="rounded-2xl border border-faintWhite bg-lighterBg/40 p-8 text-white/60">
                    {franchises.length === 0
                        ? "No franchises found for your account."
                        : "No franchises match your search."}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {filteredFranchises.map((franchise) => (
                        <Button
                            key={franchise.franchise_id}
                            onClick={() =>
                                handleSelectFranchise(franchise.franchise_id)
                            }
                            className="flex flex-col gap-2 rounded-2xl bg-lighterBg border-2 border-transparent p-5 sm:p-6 transition-all hover:border-faintWhite hover:-translate-y-[2px]"
                        >
                            <p className="text-lg sm:text-xl capitalize text-ellipsis line-clamp-2 lg:line-clamp-1">
                                {franchise.name}
                            </p>
                        </Button>
                    ))}
                </div>
            )}
        </div>
    );
}
