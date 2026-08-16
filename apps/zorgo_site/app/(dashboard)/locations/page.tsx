"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthStore, LocationStore, getLocationDisplayName } from "@zorgo";
import { authorize } from "@zorgo/universal/capabilities";
import { openNewLocationModal } from "@/components/ModalMounter";
import { navigateWithLoading } from "@/stores/RouteLoadingStore";

import { Button } from "@headlessui/react";
import { MapPin, Plus } from "lucide-react";

export default function LocationsPage() {
    const router = useRouter();
    const user = AuthStore((state) => state.user);
    const access = AuthStore((state) => state.access);
    const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
    const franchiseId = LocationStore((state) => state.franchiseId);
    const locations = LocationStore((state) => state.locations);
    const franchises = LocationStore((state) => state.franchises);
    const exitToFranchise = LocationStore((state) => state.exitToFranchise);
    const enterLocation = LocationStore((state) => state.enterLocation);

    const [searchQuery, setSearchQuery] = useState("");

    const franchise = franchises.find((f) => f.franchise_id === franchiseId);

    const franchiseLocations = useMemo(() => {
        return locations.filter(
            (loc) =>
                loc.franchise_id === franchiseId && loc.location_id !== 0,
        );
    }, [locations, franchiseId]);

    // Zorgo staff land on the location's config screen; a franchise role can't
    // open it, so they go straight to the location's numbers instead.
    const locationHome = authorize(access, {
        capability: "ztech.page.configure-location",
    })
        ? "/configure-location"
        : "/performance";

    // One location is not a choice to make — enter it and move on. This screen
    // only earns its place when there are several to pick between.
    useEffect(() => {
        const [only, ...rest] = franchiseLocations;
        if (only && rest.length === 0) {
            enterLocation(only);
            router.replace(locationHome);
            return;
        }
        exitToFranchise();
    }, [
        franchiseLocations,
        enterLocation,
        exitToFranchise,
        locationHome,
        router,
    ]);

    useEffect(() => {
        if (!franchiseId && franchises.length > 0) {
            router.replace("/franchises");
        }
    }, [franchiseId, franchises.length, router]);

    const filteredLocations = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return franchiseLocations;
        return franchiseLocations.filter((loc) => {
            const name = getLocationDisplayName(loc).toLowerCase();
            const address = loc.address?.toLowerCase() ?? "";
            return name.includes(query) || address.includes(query);
        });
    }, [franchiseLocations, searchQuery]);

    const handleSelectLocation = (locationId: number) => {
        const location = franchiseLocations.find(
            (loc) => loc.location_id === locationId,
        );
        if (!location) return;
        enterLocation(location);
        navigateWithLoading(router, locationHome);
    };

    if (!user) {
        return (
            <div className="min-h-screen bg-darkerBg text-white flex items-center justify-center p-6">
                <div className="w-full max-w-lg rounded-2xl border border-faintWhite bg-primaryBg p-6 sm:p-8 shadow-lg">
                    <div className="text-2xl font-semibold tracking-tight">
                        Manage Locations
                    </div>
                    <p className="mt-2 text-white/60">
                        Please log in to manage your locations.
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
                        <MapPin className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Manage Locations
                    </div>
                    <div className="text-white/60">
                        {franchise
                            ? `Select a location under ${franchise.name}.`
                            : "Create or configure locations under your franchise."}
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                    <div className="relative w-full sm:w-[320px]">
                        <input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search locations…"
                            className="w-full rounded-full border border-faintWhite bg-primaryBg px-5 py-3 outline-none placeholder:text-white/40 focus:border-white/70 transition-colors"
                        />
                    </div>

                    <Button
                        onClick={() =>
                            franchiseId && openNewLocationModal(franchiseId)
                        }
                        disabled={!franchiseId}
                        className="flex justify-center items-center gap-2 rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90 disabled:opacity-50"
                    >
                        <Plus strokeWidth={3} className="h-5 w-5" />
                        <div>New Location</div>
                    </Button>
                </div>
            </div>

            {filteredLocations.length === 0 ? (
                <div className="rounded-2xl border border-faintWhite bg-lighterBg/40 p-8 text-white/60">
                    {franchiseLocations.length === 0
                        ? "No locations yet. Create your first location to get started."
                        : "No locations match your search."}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {filteredLocations.map((location) => (
                        <Button
                            key={location.location_id}
                            onClick={() =>
                                handleSelectLocation(location.location_id)
                            }
                            className="flex flex-col gap-2 rounded-2xl bg-lighterBg border-2 border-transparent p-5 sm:p-6 transition-all hover:border-faintWhite hover:-translate-y-[2px] text-left"
                        >
                            <p className="text-lg sm:text-xl capitalize text-ellipsis line-clamp-2 lg:line-clamp-1">
                                {getLocationDisplayName(location)}
                            </p>
                            {location.address ? (
                                <p className="text-white opacity-50">
                                    {location.address}
                                </p>
                            ) : null}
                        </Button>
                    ))}
                </div>
            )}
        </div>
    );
}
