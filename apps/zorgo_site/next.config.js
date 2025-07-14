/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: ["picsum.photos"],
  },
  transpilePackages: ["recharts", "react-smooth", "fast-equals"],
  experimental: {
    esmExternals: "loose",
  },
};

module.exports = nextConfig;
