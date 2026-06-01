"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { LocationStore } from "@zorgo";
import { Location } from "@zorgo/universal/interfaces";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ChevronDown, MapPin } from "lucide-react";

interface Props {
    isExpanded: boolean;
    shellOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    /** When provided, called instead of setSelectedLocation — caller is responsible for switching. */
    onChange?: (loc: Location) => void;
}

const EASE = [0.4, 0, 0.2, 1] as const;
const DURATION = 0.2;

export function LocationSelector({ isExpanded, shellOpen, onOpenChange, onChange }: Props) {
    const [selectOpen, setSelectOpen] = useState(false);
    const locations = LocationStore((s) => s.locations);
    const franchiseId = LocationStore((s) => s.franchiseId);
    const selected = LocationStore((s) => s.selectedLocation);
    const setSelectedLocation = LocationStore((s) => s.setSelectedLocation);

    useEffect(() => {
        if (shellOpen === false) {
            setSelectOpen(false);
            onOpenChange?.(false);
        }
    }, [shellOpen, onOpenChange]);

    const filteredLocations =
        franchiseId != null
            ? locations.filter((loc) => loc.franchise_id === franchiseId)
            : locations;
    const real = filteredLocations.filter((l) => l.location_id !== 0);
    const fallback = real[0];
    if (!fallback) return null;

    const validatedSelected =
        selected?.location_id &&
        (franchiseId == null || selected.franchise_id === franchiseId)
            ? selected
            : null;
    const value = validatedSelected
        ? String(validatedSelected.location_id)
        : String(fallback.location_id);
    const label = validatedSelected?.name ?? fallback.name ?? "Location";

    return (
        <div className="px-2">
            <Select
                open={selectOpen}
                onOpenChange={(open) => {
                    setSelectOpen(open);
                    onOpenChange?.(open);
                }}
                value={value}
                onValueChange={(v) => {
                    const loc = real.find((l) => String(l.location_id) === v);
                    if (!loc) return;
                    if (onChange) onChange(loc);
                    else setSelectedLocation(loc);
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
                    aria-label={isExpanded ? undefined : "Select location"}
                >
                    <MapPin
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
                        {label}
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
                    {real.map((loc) => (
                        <SelectItem
                            key={loc.location_id}
                            value={String(loc.location_id)}
                            className="cursor-pointer rounded-md py-2.5 text-white focus:bg-lighterBg focus:text-white data-[highlighted]:bg-lighterBg data-[highlighted]:text-white"
                        >
                            {loc.name}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}
