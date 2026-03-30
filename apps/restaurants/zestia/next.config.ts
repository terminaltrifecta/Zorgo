import type { NextConfig } from 'next'
import { items as menuItems } from './lib/menu'
import { nameToSlug } from './app/utils/nameToSlug'

const nextConfig: NextConfig = {
    async redirects() {
        // Redirect flat WordPress-era menu item URLs (e.g. /greek-salad) to /menu/greek-salad
        const menuRedirects = (Object.values(menuItems) as Array<{ name: string }[]>)
            .flat()
            .filter((item) => item.name)
            .map((item) => ({
                source: `/${nameToSlug(item.name)}`,
                destination: `/menu/${nameToSlug(item.name)}`,
                permanent: true,
            }))

        return menuRedirects
    },
    transpilePackages: [
        "@zorgo",
        "@zorgo-website-core",
    ],
}

export default nextConfig
