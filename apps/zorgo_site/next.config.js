/** @type {import('next').NextConfig} */
const nextConfig = {
    images: {
        domains: ['picsum.photos']
    },
    experimental: {
        reactCompiler: false,
    },
}

module.exports = nextConfig
