const PLACES_API = 'https://maps.googleapis.com/maps/api/place'
const KEY = process.env.GOOGLE_PLACES_API_KEY

export async function getPlaceDetails(placeId: string) {
    const params = new URLSearchParams({
        place_id: placeId,
        fields: 'name,formatted_address,formatted_phone_number,website,rating,user_ratings_total,reviews,types,price_level',
        key: KEY!,
    })
    const res = await fetch(`${PLACES_API}/details/json?${params}`)
    const data = await res.json()
    return data.result
}
