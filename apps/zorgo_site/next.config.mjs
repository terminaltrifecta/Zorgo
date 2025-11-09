/** @type {import('next').NextConfig} */
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    domains: ["picsum.photos"],
  },
  transpilePackages: ["@zorgo/shared", "recharts", "react-smooth", "fast-equals"],
};

export default nextConfig;

initOpenNextCloudflareForDev();
