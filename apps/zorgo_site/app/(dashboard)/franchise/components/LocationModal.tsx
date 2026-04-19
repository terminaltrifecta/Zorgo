"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Input, Switch } from "@headlessui/react";
import type { Location } from "@zorgo";
import { LocationStore, useModalStore } from "@zorgo";
import ModalBase from "@/components/ModalBase";
import { Clock, MapPin } from "lucide-react";

interface LocationModalProps {
	locationId?: number;
	franchiseId?: number;
	isNew?: boolean;
}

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
const normalizeTimeForDatabase = (timeValue: string | null | undefined): string | null => {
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

const createDefaultLocation = (franchiseId: number): Partial<Location> => ({
	franchise_id: franchiseId,
	name: "",
	address: "",
	force_close: false,
	...Object.fromEntries(DAYS.flatMap((day) => [[`${day}_open`, "09:00"], [`${day}_close`, "21:00"]])),
});

export function LocationModal({ locationId, franchiseId, isNew }: LocationModalProps) {
	const locations = LocationStore((state) => state.locations);
	const updateLocation = LocationStore((state) => state.updateLocation);
	const createLocation = LocationStore((state) => state.createLocation);
	const deleteLocation = LocationStore((state) => state.deleteLocation);
	const getLocationsByFranchise = LocationStore((state) => state.getLocationsByFranchise);
	
	const close = useModalStore((state) => state.close);
	const setWorkingData = useModalStore((state) => state.setWorkingData);
	const [deleting, setDeleting] = useState(false);
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);

	// Subscribe to workingData from store
	const workingLocation = useModalStore(
		(state) => state.stack[state.stack.length - 1]?.workingData
	) as Partial<Location> | undefined;

	// Lookup original from store (only for editing)
	const originalLocation = useMemo(
		() => (locationId ? locations.find((l) => l.location_id === locationId) : null),
		[locations, locationId]
	);

	// Initialize workingData when empty
	useEffect(() => {
		if (!workingLocation) {
			if (isNew && franchiseId) {
				setWorkingData(createDefaultLocation(franchiseId));
			} else if (originalLocation) {
				// Normalize time values when loading from database
				const normalizedLocation = { ...originalLocation } as Record<string, any>;
				DAYS.forEach((day) => {
					const openKey = `${day}_open`;
					const closeKey = `${day}_close`;
					if (normalizedLocation[openKey]) {
						normalizedLocation[openKey] = normalizeTimeForInput(normalizedLocation[openKey] as string);
					}
					if (normalizedLocation[closeKey]) {
						normalizedLocation[closeKey] = normalizeTimeForInput(normalizedLocation[closeKey] as string);
					}
				});
				setWorkingData(normalizedLocation as Location);
			}
		}
	}, [workingLocation, originalLocation, isNew, franchiseId, setWorkingData]);


	if (!workingLocation) return null;

	const locationName = workingLocation.name || "";
	const isValid = locationName.length > 0;
	const updateField = <K extends keyof Location>(field: K, value: Location[K]) => {
		setWorkingData({ ...workingLocation, [field]: value });
	};

	const handleSave = async () => {
		try {
			// Normalize time values for database before saving
			const normalizedLocation = { ...workingLocation };
			DAYS.forEach((day) => {
				const openKey = `${day}_open` as keyof Location;
				const closeKey = `${day}_close` as keyof Location;
				if (normalizedLocation[openKey]) {
					normalizedLocation[openKey] = normalizeTimeForDatabase(normalizedLocation[openKey] as string) as any;
				}
				if (normalizedLocation[closeKey]) {
					normalizedLocation[closeKey] = normalizeTimeForDatabase(normalizedLocation[closeKey] as string) as any;
				}
			});

			if (isNew && franchiseId) {
				await createLocation(franchiseId, { ...normalizedLocation, name: locationName });
			} else if (locationId) {
				const { name, address, force_close, ...hours } = normalizedLocation;
				await updateLocation(locationId, { name: locationName, address, force_close, ...hours });
			}
			close();
		} catch (error) {
			console.error("Error saving location:", error);
		}
	};

	const handleDelete = async () => {
		if (!locationId) return;
		if (!confirmDelete) {
			setConfirmDelete(true);
			setDeleteError(null);
			return;
		}
		setDeleting(true);
		setDeleteError(null);
		try {
			await deleteLocation(locationId);
			if (workingLocation?.franchise_id) await getLocationsByFranchise(workingLocation.franchise_id);
			close();
		} catch (error) {
			setDeleteError(error instanceof Error ? error.message : "An unknown error occurred.");
			setDeleting(false);
		}
	};

	return (
		<ModalBase
			title={isNew ? "Add New Location" : "Location Settings"}
			description={
				isNew
					? "Create a new restaurant location for your franchise."
					: "Configure your restaurant location details and operating hours."
			}
			saveLabel={isNew ? "Create Location" : "Save Changes"}
			onSave={handleSave}
			saveDisabled={!isValid}
			onDelete={!isNew && locationId ? handleDelete : undefined}
		>
			<div className="overflow-y-auto no-scrollbar flex flex-col gap-8 flex-1">
				{confirmDelete && (
					<div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-5">
						<p className="text-red-200 font-semibold mb-3">
							Are you sure you want to delete this location? This action cannot be undone.
						</p>
						{deleteError && (
							<div className="mb-3 p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
								<p className="text-red-200 text-sm font-medium">{deleteError}</p>
							</div>
						)}
						<div className="flex gap-3">
							<Button
								onClick={() => { setConfirmDelete(false); setDeleteError(null); }}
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
							<label className="text-sm font-medium text-white/60">Location Name *</label>
							<Input type="text" value={locationName} onChange={(e) => updateField("name", e.target.value)} placeholder="e.g., Downtown, Main Street, Airport" className={INPUT_CLASS} />
						</div>
						<div className="flex flex-col gap-2">
							<label className="text-sm font-medium text-white/60">Address</label>
							<Input type="text" value={workingLocation.address || ""} onChange={(e) => updateField("address", e.target.value)} placeholder="123 Main St, City, State" className={INPUT_CLASS} />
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
							onChange={(checked) => updateField("force_close", checked)}
							className={[
								"relative inline-flex h-8 w-14 items-center rounded-full transition-colors border border-white/10",
								workingLocation.force_close ? "bg-red-500/40" : "bg-white/10",
							].join(" ")}
						>
							<span
								className={[
									"inline-block h-6 w-6 transform rounded-full transition-transform shadow-sm",
									workingLocation.force_close ? "translate-x-7 bg-white" : "translate-x-1 bg-white/60",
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
								<span className="w-full sm:w-28 font-medium text-white/80 capitalize">{day}</span>
								<div className="flex items-center gap-2 flex-1 flex-wrap">
									<Input 
										type="time" 
										value={normalizeTimeForInput(workingLocation[`${day}_open` as keyof Location] as string)} 
										onChange={(e) => updateField(`${day}_open` as keyof Location, e.target.value as any)} 
										className={`${TIME_INPUT_CLASS} w-full sm:w-auto`} 
									/>
									<span className="text-white/40">to</span>
									<Input 
										type="time" 
										value={normalizeTimeForInput(workingLocation[`${day}_close` as keyof Location] as string)} 
										onChange={(e) => updateField(`${day}_close` as keyof Location, e.target.value as any)} 
										className={`${TIME_INPUT_CLASS} w-full sm:w-auto`} 
									/>
								</div>
							</div>
						))}
					</div>
				</section>
			</div>
		</ModalBase>
	);
}

export default LocationModal;
