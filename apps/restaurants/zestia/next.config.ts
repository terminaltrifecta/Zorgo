import type { NextConfig } from 'next'
import { items as menuItems } from './lib/menu'
import { menuItemNameToSlug } from '@terminaltrifecta/zorgo'

const nextConfig: NextConfig = {
    outputFileTracingRoot: process.cwd(),
    async redirects() {
        // Redirect flat WordPress-era menu item URLs (e.g. /greek-salad) to /menu/greek-salad
        const menuRedirects = (Object.values(menuItems) as Array<{ name: string }[]>)
            .flat()
            .filter((item) => item.name)
            .map((item) => ({
                source: `/${menuItemNameToSlug(item.name)}`,
                destination: `/menu/${menuItemNameToSlug(item.name)}`,
                permanent: true,
            }))

        return menuRedirects
    },
    transpilePackages: [
        "@terminaltrifecta/zorgo",
        "@terminaltrifecta/zorgo-website-core",
    ],
}

export default nextConfig
