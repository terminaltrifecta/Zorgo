"use client";

import { useEffect, useState } from "react";
import { LocationStore } from "@zorgo";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Building2 } from "lucide-react";

interface FranchiseSelectorProps {
    isExpanded: boolean;
    /** When false (e.g. mobile drawer closed), force the menu closed so portaled content does not linger. Omit on desktop. */
    shellOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
}

export function FranchiseSelector({
    isExpanded,
    shellOpen,
    onOpenChange,
}: FranchiseSelectorProps) {
    const [selectOpen, setSelectOpen] = useState(false);

    useEffect(() => {
        if (shellOpen === false) {
            setSelectOpen(false);
            onOpenChange?.(false);
        }
    }, [shellOpen, onOpenChange]);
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
        <div className="mt-auto border-t border-faintWhite px-3 pb-4 pt-4">
            <Select
                open={selectOpen}
                onOpenChange={(open) => {
                    setSelectOpen(open);
                    onOpenChange?.(open);
                }}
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
                    className={cn(
                        "h-auto min-h-9 w-full rounded-lg border border-faintWhite bg-transparent px-3 py-2.5 text-sm font-medium text-white shadow-none transition-colors",
                        "hover:bg-lighterBg data-[state=open]:bg-transparent data-[state=open]:hover:bg-transparent",
                        "focus:ring-0 focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-faintWhite",
                        "data-[placeholder]:text-white/50",
                        "[&_svg]:text-white [&_svg]:opacity-50",
                        !isExpanded &&
                            "justify-center px-0 py-3 [&>*:last-child]:hidden",
                    )}
                    aria-label={isExpanded ? undefined : "Select franchise"}
                >
                    {isExpanded ? (
                        <div className="flex min-w-0 flex-1 items-center">
                            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg">
                                <Building2
                                    className="h-5 w-5 text-white opacity-50"
                                    aria-hidden
                                />
                            </div>
                            <span className="ml-3 truncate text-white/90">
                                {displayText}
                            </span>
                        </div>
                    ) : (
                        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg">
                            <Building2
                                className="h-5 w-5 text-white opacity-50"
                                aria-hidden
                            />
                        </div>
                    )}
                </SelectTrigger>
                <SelectContent
                    side="bottom"
                    align="start"
                    className="border-2 border-faintWhite bg-primaryBg text-white [&_svg]:text-white"
                >
                    <SelectItem
                        value="all"
                        className="cursor-pointer rounded-md py-2.5 text-white focus:bg-lighterBg focus:text-white data-[highlighted]:bg-lighterBg data-[highlighted]:text-white"
                    >
                        All Franchises
                    </SelectItem>
                    {franchises.map((franchise) => (
                        <SelectItem
                            key={franchise.franchise_id}
                            value={franchise.franchise_id.toString()}
                            className="cursor-pointer rounded-md py-2.5 text-white focus:bg-lighterBg focus:text-white data-[highlighted]:bg-lighterBg data-[highlighted]:text-white"
                        >
                            {franchise.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}
