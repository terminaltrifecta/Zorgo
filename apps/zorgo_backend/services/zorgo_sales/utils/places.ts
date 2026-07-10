const PLACES_API = 'https://maps.googleapis.com/maps/api/place'
const KEY = process.env.GOOGLE_PLACES_API_KEY

export async function getPlaceDetails(placeId: string) {
    const params = new URLSearchParams({
        place_id: placeId,
        fields: 'name,formatted_address,formatted_phone_number,website,rating,user_ratings_total,reviews,types,price_level,geometry/location',
        key: KEY!,
    })
    const res = await fetch(`${PLACES_API}/details/json?${params}`)
    const data = await res.json()
    // Surface Google's real status instead of letting a missing `result` crash later as
    // "Cannot read properties of undefined". Common cause: legacy Places API not enabled on the key.
    if (!data.result) {
        throw new Error(
            `Google Places Details failed (${data.status ?? "no status"})${data.error_message ? `: ${data.error_message}` : ""}`,
        )
    }
    return data.result
}
