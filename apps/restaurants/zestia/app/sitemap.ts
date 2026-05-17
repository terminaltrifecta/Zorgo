// app/sitemap.ts
import { MetadataRoute } from 'next'
import { menuItemNameToSlug } from '@zorgo/universal/utils/menuSlugs'
import { items as menuItems } from '@/lib/menu'  // adjust path as needed
import { cateringInfo as cateringItems } from '@/lib/catering'
import { packages as foodTruckItems } from "@/lib/foodTruck"

const BASE_URL = 'https://gozestia.com'

export default function sitemap(): MetadataRoute.Sitemap {
    const menuRoutes = Object.values(menuItems)
        .flat()
        .filter(item => item.name)
        .map(item => ({
            url: `${BASE_URL}/menu/${menuItemNameToSlug(item.name)}`,
            lastModified: new Date(),
        }))

    const cateringRoutes = Object.values(cateringItems)
        .flat()
        .filter(item => item.name)
        .map(item => ({
            url: `${BASE_URL}/catering/${menuItemNameToSlug(item.name)}`,
            lastModified: new Date(),
        }))

    const foodTruckRoutes = Object.values(foodTruckItems)
        .flat()
        .filter(item => item.name)
        .map(item => ({
            url: `${BASE_URL}/food-truck/${menuItemNameToSlug(item.name)}`,
            lastModified: new Date(),
        }))

    return [
        { url: BASE_URL, lastModified: new Date() },
        { url: `${BASE_URL}/menu`, lastModified: new Date() },
        { url: `${BASE_URL}/catering`, lastModified: new Date() },
        { url: `${BASE_URL}/careers`, lastModified: new Date() },
        { url: `${BASE_URL}/food-truck`, lastModified: new Date() },
        { url: `${BASE_URL}/about`, lastModified: new Date() },
        { url: `${BASE_URL}/locations`, lastModified: new Date() },
        ...menuRoutes,
        ...cateringRoutes,
        ...foodTruckRoutes
    ]
}
