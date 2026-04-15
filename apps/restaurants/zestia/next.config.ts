import type { NextConfig } from 'next'
import { getBaseMenuSlugRecordsByApiKey, menuItemNameToSlug } from '../../../packages/zorgo/universal/utils/menuSlugs'

const nextConfig: NextConfig = {

    transpilePackages: [
        "@zorgo",
        "@zorgo-website-core",
    ],
}

export default nextConfig
