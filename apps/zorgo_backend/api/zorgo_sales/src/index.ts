// src/index.ts

import express, { Request, Response } from 'express'
import { findPlace, getPlaceDetails } from './services/places'
import { scrapeWebsite } from './services/scraper'
import {
    derivePosInfo,
    deriveOnlineOrdering,
    deriveReviewInfo,
    computeFitScore
} from './services/analyzer'
import { RestaurantProfile, SalesRequest } from './types'

const app = express()
app.use(express.json())

app.post('/profile', async (req: Request, res: Response) => {
    const { query }: SalesRequest = req.body

    // 1. resolve query to a place
    const candidate = await findPlace(query)
    if (!candidate) return res.status(404).json({ error: 'restaurant not found' })

    // 2. get full details from places API
    const place = await getPlaceDetails(candidate.place_id)

    // 3. scrape their website if available
    const scraped = place.website
        ? await scrapeWebsite(place.website)
        : { posHints: [], deliveryPlatforms: [], hasProprietaryOrdering: false }

    // 4. derive everything
    const pos = derivePosInfo(scraped.posHints)
    const onlineOrdering = deriveOnlineOrdering(
        scraped.deliveryPlatforms,
        scraped.hasProprietaryOrdering,
        1 // locationsCount — TODO: derive from chain detection
    )
    const reviews = deriveReviewInfo(place.reviews ?? [])
    const fit = computeFitScore(pos, onlineOrdering, 1, !!place.website)

    const profile: RestaurantProfile = {
        name: place.name,
        address: place.formatted_address,
        phone: place.formatted_phone_number ?? null,
        websiteUrl: place.website ?? null,
        cuisineType: place.types?.[0] ?? 'unknown',
        locationsCount: 1,
        yearsOpen: null, // TODO: derive from google listing or web search

        pos,
        onlineOrdering,

        reviews: {
            ...reviews,
            rating: place.rating,
            count: place.user_ratings_total,
        },

        estimatedMonthlyCost:
            (pos.estimatedMonthlyCost ?? 0) + (onlineOrdering.estimatedMonthlyCommissions ?? 0),

        fit,
    }

    res.json(profile)
})

app.listen(3000, () => console.log('running on 3000'))