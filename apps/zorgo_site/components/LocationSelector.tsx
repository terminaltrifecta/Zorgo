"use client";

import { LocationStore } from "@zorgo";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
} from "@/components/ui/select";
import { MapPin } from "lucide-react";

interface Props { isExpanded: boolean }

export function LocationSelector({ isExpanded }: Props) {
    const locations = LocationStore((s) => s.locations);
    const selected = LocationStore((s) => s.selectedLocation);
    const setSelectedLocation = LocationStore((s) => s.setSelectedLocation);

    const real = locations.filter((l) => l.location_id !== 0);
    const fallback = real[0];
    if (!fallback) return null;

    const value = selected ? String(selected.location_id) : String(fallback.location_id);
    const label = selected?.name ?? fallback.name ?? "Location";

    return (
        <div className="px-3 pt-3">
            <Select
                value={value}
                onValueChange={(v) => {
                    const loc = real.find((l) => String(l.location_id) === v);
                    if (loc) setSelectedLocation(loc);
                }}
            >
                <SelectTrigger
                    className={`w-full h-9 transition-all ${
                        isExpanded ? "opacity-100" : "opacity-0 pointer-events-none"
                    }`}
                >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                        <MapPin className="h-4 w-4 text-gray-500 flex-shrink-0" />
                        <span className="text-sm truncate">{label}</span>
                    </div>
                </SelectTrigger>
                <SelectContent>
                    {real.map((loc) => (
                        <SelectItem key={loc.location_id} value={String(loc.location_id)}>
                            {loc.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}
