"use client";

import { useState, useEffect } from "react";
import { Button, Input } from "@headlessui/react";
import { Palette } from "lucide-react";
import { AuthStore, LocationStore, FranchiseDesignStore } from "@zorgo";
import { ColorPicker } from "@/components/ui/color-picker";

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
    const updateFranchise = LocationStore((state) => state.updateFranchise);

    const fetchDesignForFranchise = FranchiseDesignStore(
        (state) => state.fetchDesignForFranchise,
    );
    const updateDesign = FranchiseDesignStore((state) => state.updateDesign);
    const design = FranchiseDesignStore((state) =>
        franchiseId ? state.designs.get(franchiseId) : undefined,
    );

    const [franchiseName, setFranchiseName] = useState("");
    const [primaryColor, setPrimaryColor] = useState("#6636BF");
    const [accentColor, setAccentColor] = useState("#9943E9");
    const [backgroundColor, setBackgroundColor] = useState("#FFFFFF");
    const [hasChanges, setHasChanges] = useState(false);
    const [saving, setSaving] = useState(false);
    const [designLoading, setDesignLoading] = useState(false);

    useEffect(() => {
        if (!franchiseId) return;
        setDesignLoading(true);
        fetchDesignForFranchise(franchiseId)
            .catch(console.error)
            .finally(() => setDesignLoading(false));
    }, [franchiseId, fetchDesignForFranchise]);

    useEffect(() => {
        if (!franchise) return;
        setFranchiseName(franchise.name || "");
        setHasChanges(false);
    }, [franchise]);

    useEffect(() => {
        if (!franchiseId) return;
        if (!design) {
            setPrimaryColor("#6636BF");
            setAccentColor("#9943E9");
            setBackgroundColor("#FFFFFF");
            return;
        }
        setPrimaryColor(design.primary_color);
        setAccentColor(design.accent_color);
        setBackgroundColor(design.background_color);
        setHasChanges(false);
    }, [franchiseId, design]);

    useEffect(() => {
        if (!franchise) return;
        const nameChanged = franchiseName !== (franchise.name || "");

        const colorsChanged = design
            ? primaryColor !== design.primary_color ||
              accentColor !== design.accent_color ||
              backgroundColor !== design.background_color
            : primaryColor !== "#6636BF" ||
              accentColor !== "#9943E9" ||
              backgroundColor !== "#FFFFFF";

        setHasChanges(nameChanged || colorsChanged);
    }, [
        franchise,
        franchiseName,
        primaryColor,
        accentColor,
        backgroundColor,
        design,
    ]);

    const handleSave = async () => {
        if (!hasChanges || !franchiseId || !franchise) return;
        setSaving(true);
        try {
            if (franchiseName !== (franchise?.name || "")) {
                await updateFranchise(franchise, { name: franchiseName });
            }

            await updateDesign(franchiseId, {
                primary_color: primaryColor,
                accent_color: accentColor,
                background_color: backgroundColor,
            });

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
                        Details
                    </div>
                    <p className="mt-2 text-white/60">
                        Please log in to manage your franchise details and
                        branding.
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

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
            <div className="flex justify-between flex-col lg:flex-row lg:items-start gap-4">
                <div className="flex flex-col gap-2">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                        <Palette className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Details
                    </div>
                    <div className="text-white/60">
                        Manage franchise details and brand colors.
                    </div>
                </div>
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
            </div>

            <div className="flex flex-col gap-4 w-full sm:max-w-[calc(50%-0.5rem)]">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                    Branding
                </h2>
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

                {designLoading ? (
                    <div className="text-white/60 text-sm">
                        Loading design...
                    </div>
                ) : (
                    <ColorPicker
                        label="Brand Color"
                        value={primaryColor}
                        onChange={setPrimaryColor}
                    />
                )}
            </div>
        </div>
    );
}
