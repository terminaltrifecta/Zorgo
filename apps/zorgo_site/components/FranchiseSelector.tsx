"use client";

import { LocationStore } from "@zorgo";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
} from "@/components/ui/select";
import { Building2 } from "lucide-react";

interface FranchiseSelectorProps {
    isExpanded: boolean;
}

export function FranchiseSelector({ isExpanded }: FranchiseSelectorProps) {
    const franchises = LocationStore((state) => state.franchises);
    const franchiseId = LocationStore((state) => state.franchiseId);
    const setFranchiseId = LocationStore((state) => state.setFranchiseId);
    const getLocationsByFranchise = LocationStore(
        (state) => state.getLocationsByFranchise,
    );
    const fetchLocations = LocationStore((state) => state.fetchLocations);

    if (!franchises || franchises.length === 0) {
        console.log("[ERROR] franchisesFromStore", franchises);
        return null;
    }

    const selectValue = franchiseId != null ? franchiseId.toString() : "all";
    const displayText =
        franchiseId != null
            ? franchises.find((f) => f.franchise_id === franchiseId)?.name ||
              "Select Franchise"
            : "All Franchises";

    return (
        <div className="mt-auto px-3 pb-4 border-t border-gray-100 pt-4">
            <Select
                value={selectValue}
                onValueChange={async (value) => {
                    if (value === "all") {
                        LocationStore.setState({ franchiseId: undefined });
                        try {
                            await fetchLocations();
                        } catch (error) {
                            console.error(
                                "Error fetching all locations:",
                                error,
                            );
                        }
                    } else {
                        const newFranchiseId = parseInt(value, 10);
                        if (!isNaN(newFranchiseId)) {
                            setFranchiseId(newFranchiseId);
                            try {
                                await getLocationsByFranchise(newFranchiseId);
                            } catch (error) {
                                console.error(
                                    "Error fetching locations for franchise:",
                                    error,
                                );
                            }
                        }
                    }
                }}
            >
                <SelectTrigger
                    className={`w-full h-9 transition-all ${
                        isExpanded
                            ? "opacity-100"
                            : "opacity-0 pointer-events-none"
                    }`}
                >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Building2 className="h-4 w-4 text-gray-500 flex-shrink-0" />
                        <span className="text-sm truncate">{displayText}</span>
                    </div>
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All Franchises</SelectItem>
                    {franchises.map((franchise) => (
                        <SelectItem
                            key={franchise.franchise_id}
                            value={franchise.franchise_id.toString()}
                        >
                            {franchise.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}
