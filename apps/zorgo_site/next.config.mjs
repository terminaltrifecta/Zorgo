/** @type {import('next').NextConfig} */
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig = {
  images: {
    domains: ["picsum.photos"],
  },
  transpilePackages: ["recharts", "react-smooth", "fast-equals"],

};

export default nextConfig;

initOpenNextCloudflareForDev();
