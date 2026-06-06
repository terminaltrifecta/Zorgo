// src/types.ts

export interface SalesRequest {
    address: string;
}

export interface PosInfo {
    provider: string       // "toast" | "square" | "clover" | "lightspeed" | "unknown"
    confidence: "high" | "medium" | "low"
    estimatedMonthlyCost: number | null // determine monthly cost * location count
}

export interface OnlineOrderingInfo {
    hasProprietaryOrdering: boolean // we want no proprietary ordering systems
    platforms: string[]           // ["doordash", "ubereats", "grubhub"]
    estimatedMonthlyCommissions: number | null // derived from platform count + avg order volume
}

export interface ReviewInfo {
    rating: number
    count: number
    velocity: "growing" | "stable" | "declining" | null
    topItems: string[]            // most mentioned dishes in reviews
    topComplaints: string[]       // what NOT to bring up
    ownerResponds: boolean        // signals engaged owner
}

export interface FitScore {
    score: number                 // 0-100
    reasons: string[]             // human readable, use these when you walk in
    recommendedAngle: string      // single sentence: your best opener for this specific place
}

export interface RestaurantProfile {
    // identity
    name: string
    address: string
    phone: string | null
    websiteUrl: string | null


    cuisineType: string
    topItems: string[]
    topPraises: string[]
    topComplaints: string[]


    locationsCount: number
    yearsOpen: number | null

    // tech stack
    pos: PosInfo
    onlineOrdering: OnlineOrderingInfo

    // reviews + charm data
    reviews: ReviewInfo

    // derived
    estimatedMonthlyCost: number | null // pos cost + commission bleed combined
    fit: FitScore
}