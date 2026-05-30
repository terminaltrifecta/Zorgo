"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { LocationStore } from "@zorgo";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Building2, ChevronDown } from "lucide-react";

interface FranchiseSelectorProps {
    isExpanded: boolean;
    /** When false (e.g. mobile drawer closed), force the menu closed so portaled content does not linger. Omit on desktop. */
    shellOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
}

const EASE = [0.4, 0, 0.2, 1] as const;
const DURATION = 0.2;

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
        <div className="px-2">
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
                        "flex h-9 w-full items-center overflow-hidden rounded-lg border border-faintWhite bg-transparent text-sm font-medium text-white shadow-none",
                        "transition-[padding,background-color] duration-200",
                        "hover:bg-lighterBg data-[state=open]:bg-transparent",
                        "focus:ring-0 focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-faintWhite",
                        "[&>svg:last-child]:hidden",
                        isExpanded ? "px-2.5" : "justify-center px-0",
                    )}
                    aria-label={isExpanded ? undefined : "Select franchise"}
                >
                    <Building2
                        className="h-5 w-5 flex-shrink-0 text-white opacity-60"
                        aria-hidden
                    />
                    <motion.span
                        initial={false}
                        animate={{
                            maxWidth: isExpanded ? 200 : 0,
                            opacity: isExpanded ? 1 : 0,
                            marginLeft: isExpanded ? 8 : 0,
                        }}
                        transition={{
                            duration: DURATION,
                            ease: EASE,
                            opacity: {
                                duration: 0.15,
                                delay: isExpanded ? 0.075 : 0,
                                ease: EASE,
                            },
                        }}
                        className="min-w-0 flex-1 truncate text-left text-white/90"
                    >
                        {displayText}
                    </motion.span>
                    <motion.span
                        initial={false}
                        animate={{
                            maxWidth: isExpanded ? 16 : 0,
                            opacity: isExpanded ? 0.6 : 0,
                            marginLeft: isExpanded ? 4 : 0,
                        }}
                        transition={{ duration: DURATION, ease: EASE }}
                        className="flex flex-shrink-0 items-center overflow-hidden"
                        aria-hidden
                    >
                        <ChevronDown className="h-4 w-4 text-white" />
                    </motion.span>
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
