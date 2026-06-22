import type { NextConfig } from 'next'
import path from 'path'

const monorepoRoot = path.resolve(__dirname, '../../..')

const nextConfig: NextConfig = {
    outputFileTracingRoot: monorepoRoot,
    turbopack: {
        root: monorepoRoot,
    },
    experimental: {
        // ponytail: limits workerd parallelism during opennextjs-cloudflare build to prevent SQLite lock contention
        cpus: 1,
    },
    async redirects() {
        return []
    },
    transpilePackages: [
        "@zorgo",
        "@zorgo-website-core",
    ],
}

export default nextConfig
