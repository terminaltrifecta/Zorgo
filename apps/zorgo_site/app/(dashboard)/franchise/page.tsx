"use client";

import { useState, useEffect } from "react";
import { Button, Input } from "@headlessui/react";
import { Pencil, Plus, MapPin, Building2, Power, Palette } from "lucide-react";
import {
    AuthStore,
    LocationStore,
    FranchiseDesignStore,
    getLocationDisplayName,
} from "@zorgo";
import {
    openLocationModal,
    openNewLocationModal,
} from "@/components/ModalMounter";
import { ColorPicker } from "@/components/ui/color-picker";

function getContrastText(hex: string) {
    // Returns white/black text based on background luminance.
    const normalized = hex?.replace("#", "");
    if (!normalized || (normalized.length !== 3 && normalized.length !== 6))
        return "#FFFFFF";
    const full =
        normalized.length === 3
            ? normalized
                  .split("")
                  .map((c) => c + c)
                  .join("")
            : normalized;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    const yiq = (r * 299 + g * 587 + b * 114) / 1000;
    return yiq >= 160 ? "#0B0B0E" : "#FFFFFF";
}

export default function FranchisePage() {
    const user = AuthStore((state) => state.user);
    const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
    const franchiseId = LocationStore((state) => state.franchiseId);
    const franchise = LocationStore(
        (state) =>
            state.franchises.find(
                (f) => f.franchise_id === state.franchiseId,
            ) ?? null,
    );
    const getFranchises = LocationStore((state) => state.getFranchises);
    const updateFranchise = LocationStore((state) => state.updateFranchise);

    const locations = LocationStore((state) => state.locations);
    const getLocationsByFranchise = LocationStore(
        (state) => state.getLocationsByFranchise,
    );

    const fetchDesignForFranchise = FranchiseDesignStore(
        (state) => state.fetchDesignForFranchise,
    );
    const updateDesign = FranchiseDesignStore((state) => state.updateDesign);
    const getDesign = FranchiseDesignStore((state) => state.getDesign);

    // Local state for editing
    const [franchiseName, setFranchiseName] = useState("");
    const [primaryColor, setPrimaryColor] = useState("#6636BF");
    const [accentColor, setAccentColor] = useState("#9943E9");
    const [backgroundColor, setBackgroundColor] = useState("#FFFFFF");
    const [hasChanges, setHasChanges] = useState(false);
    const [saving, setSaving] = useState(false);
    const [designLoading, setDesignLoading] = useState(false);

    // Fetch franchises, design, and locations when franchiseId is available
    useEffect(() => {
        if (!franchiseId) return;
        setDesignLoading(true);
        Promise.all([
            getFranchises(),
            fetchDesignForFranchise(franchiseId),
            getLocationsByFranchise(franchiseId),
        ])
            .catch(console.error)
            .finally(() => setDesignLoading(false));
    }, [
        franchiseId,
        getFranchises,
        fetchDesignForFranchise,
        getLocationsByFranchise,
    ]);

    // Sync local state with franchise and design data
    useEffect(() => {
        if (!franchise) return;
        setFranchiseName(franchise.name || "");
        const design = getDesign(franchiseId || 0);
        if (design) {
            setPrimaryColor(design.primary_color);
            setAccentColor(design.accent_color);
            setBackgroundColor(design.background_color);
        }
        setHasChanges(false);
    }, [franchise, franchiseId, getDesign]);

    // Check for changes
    useEffect(() => {
        if (!franchise) return;
        const design = getDesign(franchiseId || 0);
        const nameChanged = franchiseName !== (franchise.name || "");

        // Check if colors have changed from the loaded design OR from defaults if no design exists
        const colorsChanged = design
            ? primaryColor !== design.primary_color ||
              accentColor !== design.accent_color ||
              backgroundColor !== design.background_color
            : // If no design exists, check against default values
              primaryColor !== "#6636BF" ||
              accentColor !== "#9943E9" ||
              backgroundColor !== "#FFFFFF";

        setHasChanges(nameChanged || colorsChanged);
    }, [
        franchise,
        franchiseName,
        primaryColor,
        accentColor,
        backgroundColor,
        franchiseId,
        getDesign,
    ]);

    const handleSave = async () => {
        if (!hasChanges || !franchiseId) return;
        setSaving(true);
        try {
            // Update franchise name if changed
            if (franchiseName !== (franchise?.name || "")) {
                await updateFranchise(franchiseId, { name: franchiseName });
            }

            // Update design colors
            await updateDesign(franchiseId, {
                primary_color: primaryColor,
                accent_color: accentColor,
                background_color: backgroundColor,
            });

            // Refetch to update store and reset hasChanges
            await getFranchises();
            await fetchDesignForFranchise(franchiseId);
        } catch (error) {
            console.error("Error saving franchise:", error);
        } finally {
            setSaving(false);
        }
    };

    if (!user) {
        return (
            <div className="min-h-screen bg-darkerBg text-white flex items-center justify-center p-6">
                <div className="w-full max-w-lg rounded-2xl border border-faintWhite bg-primaryBg p-6 sm:p-8 shadow-lg">
                    <div className="text-2xl font-semibold tracking-tight">
                        Franchise Settings
                    </div>
                    <p className="mt-2 text-white/60">
                        Please log in to manage your franchise.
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

    if (!franchiseId || !franchise) {
        return (
            <div className="min-h-screen bg-primaryBg text-white flex items-center justify-center p-6">
                <div className="animate-pulse text-white/60">
                    Loading franchise...
                </div>
            </div>
        );
    }

    // Render even if franchise hasn't loaded yet (locations can still be shown)
    return (
        <div className="w-full min-h-screen bg-primaryBg text-white -mx-4 sm:-mx-6 lg:-mx-8 -my-4 sm:-my-6 lg:-my-8 px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
            {/* Header */}
            <div className="flex justify-between flex-col lg:flex-row lg:items-start gap-4">
                <div className="flex flex-col gap-2">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                        <Building2 className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Franchise Settings
                    </div>
                    <div className="text-white/60">
                        Manage franchise details, brand colors, and locations.
                    </div>
                </div>
                {franchise && (
                    <Button
                        onClick={handleSave}
                        disabled={!hasChanges || saving}
                        className={[
                            "w-full sm:w-auto flex items-center justify-center rounded-full px-5 py-3 font-semibold shadow-lg transition-all",
                            hasChanges && !saving
                                ? "bg-white text-primaryBg hover:opacity-90"
                                : "bg-white/20 text-white/50 cursor-not-allowed",
                        ].join(" ")}
                    >
                        {saving ? "Saving..." : "Save Changes"}
                    </Button>
                )}
            </div>

            {/* Branding Details */}
            {franchise && (
                <div className="flex flex-col gap-4 w-full sm:max-w-[calc(50%-0.5rem)]">
                    <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                        Branding Details
                    </h2>
                    {/* Franchise Name */}
                    <div className="flex flex-col gap-2">
                        <label className="text-sm font-medium text-white/60">
                            Franchise Name
                        </label>
                        <Input
                            type="text"
                            value={franchiseName}
                            onChange={(e) => setFranchiseName(e.target.value)}
                            placeholder="Enter franchise name"
                            className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                        />
                    </div>

                    {/* Brand Color */}

                    {designLoading ? (
                        <div className="text-white/60 text-sm">
                            Loading design...
                        </div>
                    ) : (
                        <>
                            <ColorPicker
                                label="Brand Color"
                                value={primaryColor}
                                onChange={setPrimaryColor}
                            />
                        </>
                    )}
                </div>
            )}

            {/* Locations */}
            <div>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
                    <div>
                        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                            Locations
                        </h2>
                        <p className="text-white/60 text-sm">
                            Manage your restaurant locations and their settings.
                        </p>
                    </div>
                    <Button
                        onClick={() =>
                            franchiseId && openNewLocationModal(franchiseId)
                        }
                        className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90"
                    >
                        <Plus className="w-5 h-5" />
                        Add Location
                    </Button>
                </div>
                <div className="flex flex-col gap-4 w-full">
                    {!locations || locations.length === 0 ? (
                        <div className="rounded-xl border border-faintWhite bg-primaryBg/60 p-6 text-white/60">
                            <div className="flex items-center gap-3">
                                <MapPin className="w-5 h-5 text-white/50" />
                                <p className="font-semibold text-white/70">
                                    No locations found.
                                </p>
                            </div>
                            <p className="mt-2">
                                Create your first location to start configuring
                                hours and status.
                            </p>
                            <Button
                                onClick={() =>
                                    franchiseId &&
                                    openNewLocationModal(franchiseId)
                                }
                                className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-white text-primaryBg px-5 py-3 font-semibold shadow-lg transition-all hover:opacity-90"
                            >
                                Add Your First Location
                            </Button>
                        </div>
                    ) : (
                        <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
                            {locations.map((location) => {
                                if (!location || !location.location_id) {
                                    console.warn("Invalid location:", location);
                                    return null;
                                }
                                return (
                                    <div
                                        key={location.location_id}
                                        className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between p-5 sm:p-6 bg-lighterBg rounded-2xl border-2 border-transparent hover:border-faintWhite transition-all cursor-pointer"
                                        onClick={() =>
                                            openLocationModal(
                                                location.location_id,
                                            )
                                        }
                                    >
                                        <div className="flex items-center gap-4">
                                            <MapPin className="w-6 h-6 text-white flex-shrink-0" />
                                            <div>
                                                <h3 className="font-semibold text-white">
                                                    {getLocationDisplayName(
                                                        location,
                                                    )}
                                                </h3>
                                                {location.address && (
                                                    <p className="text-sm text-white/60">
                                                        {location.address}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 flex-wrap">
                                            {/* Status indicator */}
                                            <div
                                                className={[
                                                    "flex items-center gap-2 px-3 py-1 rounded-full text-sm border",
                                                    location.force_close
                                                        ? "bg-red-500 text-white border-red-500/30"
                                                        : "bg-emerald-500 text-white border-emerald-500/30",
                                                ].join(" ")}
                                            >
                                                <Power
                                                    className="w-4 h-4"
                                                    strokeWidth={3}
                                                />
                                                {location.force_close
                                                    ? "Closed"
                                                    : "Open"}
                                            </div>

                                            <Button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    openLocationModal(
                                                        location.location_id,
                                                    );
                                                }}
                                                className="p-2 rounded-full text-white/80 hover:bg-white hover:text-primaryBg transition-colors"
                                            >
                                                <Pencil className="w-5 h-5" />
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
