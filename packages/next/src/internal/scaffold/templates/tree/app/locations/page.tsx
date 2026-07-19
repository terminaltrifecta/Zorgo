"use client";
import { useRouter } from "next/navigation";
import { useLocation } from "@zorgo/next";
import type { Location } from "@zorgo/universal/interfaces";
import { FindLocation } from "@zorgo/next/components";

export default function LocationsPage() {
    const router = useRouter();
    const { availableLocations, currentLocation, setLocation } = useLocation();

    function handleSelect(location: Location) {
        setLocation(location);
        router.push("/menu");
    }

    return (
        <div className="p-8 md:p-16">
            <div className="max-w-2xl mx-auto w-full">
                <h1 className="text-4xl font-extrabold text-primary text-center mb-8">
                    Locations
                </h1>
                <FindLocation
                    locations={availableLocations}
                    selectedLocation={currentLocation}
                    onSelect={handleSelect}
                />
            </div>
        </div>
    );
}
