/** @type {import('next').NextConfig} */
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig = {
  images: {
    domains: ["picsum.photos"],
  },
  transpilePackages: ["recharts", "react-smooth", "fast-equals"],
};

export default nextConfig;

// Only initialize Cloudflare dev mode when NOT building for Vercel
if (!process.env.VERCEL) {
  initOpenNextCloudflareForDev();
}
