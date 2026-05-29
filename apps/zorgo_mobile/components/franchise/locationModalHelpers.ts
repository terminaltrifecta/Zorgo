import type { Location } from "@zorgo/universal/interfaces";
import { useModalStore } from "@zorgo/universal/store/ModalStore";

export const LOCATION_DAYS = [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
] as const;

export type LocationDay = (typeof LOCATION_DAYS)[number];

type LocationDayTimeKey = `${LocationDay}_open` | `${LocationDay}_close`;

export function normalizeTimeForInput(
    timeValue: string | null | undefined,
): string {
    if (!timeValue) return "";

    const withoutTimezone = timeValue.split(/[+-]/)[0] ?? timeValue;
    const parts = withoutTimezone.split(":");
    if (parts.length >= 2) {
        const hours = parts[0]?.padStart(2, "0") || "00";
        const minutes = parts[1]?.padStart(2, "0") || "00";
        return `${hours}:${minutes}`;
    }

    return timeValue;
}

export function normalizeTimeForDatabase(
    timeValue: string | null | undefined,
): string | null {
    if (!timeValue) return null;

    if (timeValue.match(/^\d{2}:\d{2}:\d{2}/)) {
        return timeValue;
    }

    const parts = timeValue.split(":");
    if (parts.length >= 2) {
        const hours = parts[0]?.padStart(2, "0") || "00";
        const minutes = parts[1]?.padStart(2, "0") || "00";
        return `${hours}:${minutes}:00`;
    }

    return timeValue;
}

export function createDefaultLocation(
    franchiseId: number,
): Partial<Location> {
    return {
        franchise_id: franchiseId,
        name: "",
        address: "",
        force_close: false,
        ...Object.fromEntries(
            LOCATION_DAYS.flatMap((day) => [
                [`${day}_open`, "09:00"],
                [`${day}_close`, "21:00"],
            ]),
        ),
    };
}

export function normalizeLocationTimesForInput(
    location: Location,
): Partial<Location> {
    const normalized = { ...location } as Record<string, unknown>;
    for (const day of LOCATION_DAYS) {
        const openKey = `${day}_open`;
        const closeKey = `${day}_close`;
        if (normalized[openKey]) {
            normalized[openKey] = normalizeTimeForInput(
                normalized[openKey] as string,
            );
        }
        if (normalized[closeKey]) {
            normalized[closeKey] = normalizeTimeForInput(
                normalized[closeKey] as string,
            );
        }
    }
    return normalized as Partial<Location>;
}

export function normalizeLocationTimesForDatabase(
    location: Partial<Location>,
): Partial<Location> {
    const normalized = { ...location };
    for (const day of LOCATION_DAYS) {
        const openKey = `${day}_open` as LocationDayTimeKey;
        const closeKey = `${day}_close` as LocationDayTimeKey;
        if (normalized[openKey]) {
            normalized[openKey] =
                normalizeTimeForDatabase(normalized[openKey]) ?? undefined;
        }
        if (normalized[closeKey]) {
            normalized[closeKey] =
                normalizeTimeForDatabase(normalized[closeKey]) ?? undefined;
        }
    }
    return normalized;
}

export function openLocationModal(
    location: Location,
    onSaved?: () => void,
) {
    useModalStore.getState().openModal({
        type: "LOCATION_MODAL",
        props: { location, onSaved },
    });
}

export function openNewLocationModal(
    franchiseId: number,
    onSaved?: () => void,
) {
    useModalStore.getState().openModal({
        type: "LOCATION_MODAL",
        props: { franchiseId, isNew: true, onSaved },
    });
}
