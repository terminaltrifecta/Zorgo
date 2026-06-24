export type NearestRestaurantResult = {
    location_id: number
    milesToCustomer: number
}

// lat/lng keyed by your DB location IDs
const RESTAURANT_LOCATIONS: { location_id: number; lat: number; lng: number }[] = [
    { location_id: 1, lat: 42.123, lng: -83.456 },
    { location_id: 2, lat: 42.234, lng: -83.567 },
    { location_id: 3, lat: 42.345, lng: -83.678 },
]

export async function getNearestRestaurantMiles(customerCoords: {
    lat: number
    lng: number
}): Promise<NearestRestaurantResult> {
    const origins = RESTAURANT_LOCATIONS.map(r => `${r.lat},${r.lng}`).join("|")
    const destination = `${customerCoords.lat},${customerCoords.lng}`

    const res = await fetch(
        `/api/distance-matrix?origins=${encodeURIComponent(origins)}&destination=${encodeURIComponent(destination)}`
    )

    if (!res.ok) throw new Error("Distance Matrix request failed")

    const data = await res.json()

    let nearest: NearestRestaurantResult = { location_id: RESTAURANT_LOCATIONS[0]?.location_id ?? 0, milesToCustomer: Infinity }

    data.rows.forEach((row: any, i: number) => {
        const meters: number = row.elements[0].distance?.value ?? Infinity
        if (meters < nearest.milesToCustomer) {
            nearest = {
                location_id: RESTAURANT_LOCATIONS[i]?.location_id ?? 0,
                milesToCustomer: Math.round((meters / 1609.34) * 100) / 100,
            }
        }
    })

    return nearest
}