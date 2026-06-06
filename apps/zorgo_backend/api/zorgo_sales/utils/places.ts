// src/services/places.ts
// responsible for: resolving query -> google place -> raw data

import axios from 'axios'

const PLACES_API = 'https://maps.googleapis.com/maps/api/place'
const KEY = process.env.GOOGLE_PLACES_API_KEY

export async function findPlace(query: string) {
    const search = await axios.get(`${PLACES_API}/findplacefromtext/json`, {
        params: {
            input: query,
            inputtype: 'textquery',
            fields: 'place_id,name,formatted_address',
            key: KEY
        }
    })
    return search.data.candidates[0] ?? null
}

export async function getPlaceDetails(placeId: string) {
    const details = await axios.get(`${PLACES_API}/details/json`, {
        params: {
            place_id: placeId,
            fields: [
                'name',
                'formatted_address',
                'formatted_phone_number',
                'website',
                'rating',
                'user_ratings_total',
                'reviews',
                'opening_hours',
                'types',
                'price_level',
            ].join(','),
            key: KEY
        }
    })
    return details.data.result
}