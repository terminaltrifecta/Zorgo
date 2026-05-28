import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
    outputFileTracingRoot: process.cwd(),
    async redirects() {
        return []
    },
    transpilePackages: [
        "@zorgo",
        "@zorgo-website-core",
    ],
}

export default nextConfig
