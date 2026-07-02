"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Switch } from "@headlessui/react";
import { Clock, MapPin, Trash2 } from "lucide-react";
import type { Location } from "@zorgo";
import { AuthStore, LocationStore } from "@zorgo";

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
const INPUT_CLASS =
	"w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors";
const TIME_INPUT_CLASS =
	"rounded-xl bg-primaryBg/60 border-2 border-transparent py-3 px-4 text-white text-sm outline-none focus:border-faintWhite transition-colors [color-scheme:dark]";

/**
 * Normalizes a time value from the database to HH:MM format for HTML time inputs.
 * Handles formats like:
 * - "09:00:00" -> "09:00"
 * - "09:00:00+00:00" -> "09:00"
 * - "09:00" -> "09:00"
 * - null/undefined -> ""
 */
const normalizeTimeForInput = (timeValue: string | null | undefined): string => {
	if (!timeValue) return "";

	// Remove timezone information if present (e.g., "+00:00", "-05:00")
	const withoutTimezone = timeValue.split(/[+-]/)[0] ?? timeValue;

	// Extract HH:MM from HH:MM:SS format
	const parts = withoutTimezone.split(":");
	if (parts.length >= 2) {
		const hours = parts[0]?.padStart(2, "0") || "00";
		const minutes = parts[1]?.padStart(2, "0") || "00";
		return `${hours}:${minutes}`;
	}

	return timeValue;
};

/**
 * Normalizes a time value from HTML input (HH:MM) to database format (HH:MM:SS).
 * PostgreSQL time with time zone expects HH:MM:SS format.
 */
const normalizeTimeForDatabase = (
	timeValue: string | null | undefined,
): string | null => {
	if (!timeValue) return null;

	// If already in HH:MM:SS format, return as is
	if (timeValue.match(/^\d{2}:\d{2}:\d{2}/)) {
		return timeValue;
	}

	// Convert HH:MM to HH:MM:00
	const parts = timeValue.split(":");
	if (parts.length >= 2) {
		const hours = parts[0]?.padStart(2, "0") || "00";
		const minutes = parts[1]?.padStart(2, "0") || "00";
		return `${hours}:${minutes}:00`;
	}

	return timeValue;
};

export default function ConfigureLocationPage() {
    // ensures user is logged in
    const user = AuthStore((state) => state.user);
    const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
    const router = useRouter();

    const selectedLocation = LocationStore((state) => state.selectedLocation);
    const updateLocation = LocationStore((state) => state.updateLocation);
    const deleteLocation = LocationStore((state) => state.deleteLocation);

    const [workingLocation, setWorkingLocation] = useState<Partial<Location> | null>(null);
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    useEffect(() => {
        if (!selectedLocation) {
            setWorkingLocation(null);
            return;
        }

        // Normalize time values when loading from database for time inputs
        const normalized = { ...selectedLocation } as Record<string, any>;
        DAYS.forEach((day) => {
            const openKey = `${day}_open`;
            const closeKey = `${day}_close`;
            if (normalized[openKey]) {
                normalized[openKey] = normalizeTimeForInput(normalized[openKey] as string);
            }
            if (normalized[closeKey]) {
                normalized[closeKey] = normalizeTimeForInput(normalized[closeKey] as string);
            }
        });

        setWorkingLocation(normalized as Partial<Location>);
        setConfirmDelete(false);
        setDeleteError(null);
    }, [selectedLocation]);

    if (!user) {
        return (
            <div className="min-h-screen bg-darkerBg text-white flex items-center justify-center p-6">
                <div className="w-full max-w-lg rounded-2xl border border-faintWhite bg-primaryBg p-6 sm:p-8 shadow-lg">
                    <div className="text-2xl font-semibold tracking-tight">
                        Configure Location
                    </div>
                    <p className="mt-2 text-white/60">
                        Please log in to configure your location.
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

    const locationName = workingLocation?.name ?? "";
    const isValid = locationName.trim().length > 0;

    const updateField = (field: keyof Location, value: any) => {
        setWorkingLocation((prev) => {
            if (!prev) return prev;
            return { ...prev, [field]: value };
        });
    };

    const handleSave = async () => {
        if (!selectedLocation || !workingLocation) return;
        if (!isValid) return;

        setSaving(true);
        try {
            const normalized = { ...workingLocation } as Record<string, any>;
            DAYS.forEach((day) => {
                const openKey = `${day}_open` as keyof Location;
                const closeKey = `${day}_close` as keyof Location;

                if (normalized[openKey]) {
                    normalized[openKey] = normalizeTimeForDatabase(normalized[openKey] as string) as any;
                }
                if (normalized[closeKey]) {
                    normalized[closeKey] = normalizeTimeForDatabase(normalized[closeKey] as string) as any;
                }
            });

            const { name: _name, address, force_close, ...hours } = normalized as Partial<Location> &
                Record<string, any>;
            await updateLocation(
                {
                    // ensure name is correct even if workingLocation had stale value
                    name: locationName,
                    address,
                    force_close: force_close ?? false,
                    ...hours,
                },
                selectedLocation,
            );

            setConfirmDelete(false);
            setDeleteError(null);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!selectedLocation?.location_id) return;
        if (!confirmDelete) return;

        setDeleting(true);
        setDeleteError(null);
        try {
            await deleteLocation(selectedLocation.location_id);
            router.push("/locations");
        } catch (error) {
            setDeleteError(error instanceof Error ? error.message : "An unknown error occurred.");
            setDeleting(false);
        }
    };

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-16">
            <div className="flex justify-between flex-col lg:flex-row gap-4">
                <div className="flex flex-col gap-2">
                    <div className="text-3xl sm:text-4xl font-semibold tracking-tight flex items-center gap-3">
                        <MapPin className="w-8 h-8 sm:w-10 sm:h-10 text-white/80" />
                        Configure Location
                    </div>
                    <div className="text-white/60">
                        Configure your location details and operating hours.
                    </div>
                </div>

                <div className="flex items-center gap-3 mt-2 lg:mt-0">
                    {selectedLocation ? (
                        <Button
                            onClick={handleSave}
                            disabled={!isValid || saving}
                            className={[
                                "w-full sm:w-auto flex items-center justify-center rounded-full px-5 py-3 font-semibold shadow-lg transition-all",
                                !isValid || saving
                                    ? "bg-white/20 text-white/50 cursor-not-allowed"
                                    : "bg-white text-primaryBg hover:opacity-90",
                            ].join(" ")}
                        >
                            {saving ? "Saving..." : "Save Changes"}
                        </Button>
                    ) : null}
                    {selectedLocation ? (
                        <Button
                            onClick={() => setConfirmDelete(true)}
                            className="w-12 h-12 rounded-full bg-red-500 text-white hover:bg-red-600 flex items-center justify-center shadow-lg"
                            aria-label="Delete location"
                        >
                            <Trash2 className="w-5 h-5" />
                        </Button>
                    ) : null}
                </div>
            </div>

            {!selectedLocation || !workingLocation ? (
                <div className="rounded-2xl border border-faintWhite bg-lighterBg/40 p-8 text-white/60">
                    No location selected.
                </div>
            ) : (
                <div className="flex flex-col gap-8">
                    {confirmDelete && (
                        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-5">
                            <p className="text-red-200 font-semibold mb-3">
                                Are you sure you want to delete this location? This action cannot be undone.
                            </p>
                            {deleteError && (
                                <div className="mb-3 p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
                                    <p className="text-red-200 text-sm font-medium">
                                        {deleteError}
                                    </p>
                                </div>
                            )}
                            <div className="flex gap-3 flex-wrap">
                                <Button
                                    onClick={() => {
                                        setConfirmDelete(false);
                                        setDeleteError(null);
                                    }}
                                    disabled={deleting}
                                    className="px-5 py-3 rounded-xl bg-lighterBg/60 text-white/80 hover:bg-lighterBg transition disabled:opacity-50"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={handleDelete}
                                    disabled={deleting}
                                    className="px-5 py-3 bg-red-500 text-white rounded-xl hover:bg-red-600 transition disabled:opacity-50"
                                >
                                    {deleting ? "Deleting..." : "Yes, Delete Location"}
                                </Button>
                            </div>
                        </div>
                    )}

                    <section>
                        <div className="flex items-center gap-2 mb-4">
                            <MapPin className="w-5 h-5 text-white/70" />
                            <h3 className="font-bold text-lg">Location Information</h3>
                        </div>
                        <div className="grid gap-4">
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-medium text-white/60">
                                    Location Name *
                                </label>
                                <Input
                                    type="text"
                                    value={locationName}
                                    onChange={(e) =>
                                        updateField("name", e.target.value)
                                    }
                                    placeholder="e.g., Downtown, Main Street, Airport"
                                    className={INPUT_CLASS}
                                />
                            </div>
                            <div className="flex flex-col gap-2">
                                <label className="text-sm font-medium text-white/60">
                                    Address
                                </label>
                                <Input
                                    type="text"
                                    value={workingLocation.address || ""}
                                    onChange={(e) =>
                                        updateField("address", e.target.value)
                                    }
                                    placeholder="123 Main St, City, State"
                                    className={INPUT_CLASS}
                                />
                            </div>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-white/10 bg-darkerBg/40 p-5">
                        <div className="flex items-start sm:items-center justify-between gap-4 flex-col sm:flex-row">
                            <div>
                                <h3 className="font-bold text-white">Force Close</h3>
                                <p className="text-sm text-white/60">
                                    Temporarily close this location. Orders will not be accepted.
                                </p>
                            </div>
                            <Switch
                                checked={workingLocation.force_close || false}
                                onChange={(checked) =>
                                    updateField("force_close", checked)
                                }
                                className={[
                                    "relative inline-flex h-8 w-14 items-center rounded-full transition-colors border border-white/10",
                                    workingLocation.force_close
                                        ? "bg-red-500/40"
                                        : "bg-white/10",
                                ].join(" ")}
                            >
                                <span
                                    className={[
                                        "inline-block h-6 w-6 transform rounded-full transition-transform shadow-sm",
                                        workingLocation.force_close
                                            ? "translate-x-7 bg-white"
                                            : "translate-x-1 bg-white/60",
                                    ].join(" ")}
                                />
                            </Switch>
                        </div>
                    </section>

                    <section>
                        <div className="flex items-center gap-2 mb-4">
                            <Clock className="w-5 h-5 text-white/70" />
                            <h3 className="font-bold text-lg">Operating Hours</h3>
                        </div>
                        <div className="grid gap-3">
                            {DAYS.map((day) => (
                                <div
                                    key={day}
                                    className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4 p-4 bg-lighterBg/60 border border-white/10 rounded-xl"
                                >
                                    <span className="w-full sm:w-28 font-medium text-white/80 capitalize">
                                        {day}
                                    </span>
                                    <div className="flex items-center gap-2 flex-1 flex-wrap">
                                        <Input
                                            type="time"
                                            value={normalizeTimeForInput(
                                                workingLocation[`${day}_open` as keyof Location] as
                                                    | string
                                                    | null
                                                    | undefined,
                                            )}
                                            onChange={(e) =>
                                                updateField(
                                                    `${day}_open` as keyof Location,
                                                    e.target.value as any,
                                                )
                                            }
                                            className={`${TIME_INPUT_CLASS} w-full sm:w-auto`}
                                        />
                                        <span className="text-white/40">
                                            to
                                        </span>
                                        <Input
                                            type="time"
                                            value={normalizeTimeForInput(
                                                workingLocation[`${day}_close` as keyof Location] as
                                                    | string
                                                    | null
                                                    | undefined,
                                            )}
                                            onChange={(e) =>
                                                updateField(
                                                    `${day}_close` as keyof Location,
                                                    e.target.value as any,
                                                )
                                            }
                                            className={`${TIME_INPUT_CLASS} w-full sm:w-auto`}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
}
