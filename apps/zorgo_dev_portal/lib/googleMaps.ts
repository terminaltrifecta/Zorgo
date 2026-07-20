import { setOptions } from "@googlemaps/js-api-loader";

let initialized = false;

// ponytail: module-level guard — setOptions() warns if called more than once,
// and PlacesAutocomplete + HexGridMap both need to call this on mount.
export function initializeMaps() {
    if (initialized) return;
    initialized = true;
    setOptions({ key: process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY!, v: "weekly" });
}

export function getCurrentPosition(): Promise<GeolocationCoordinates | null> {
    return new Promise((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
            (p) => resolve(p.coords),
            () => resolve(null),
            { timeout: 3000 },
        );
    });
}
