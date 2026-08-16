/** @type {import('next').NextConfig} */
import path from "node:path";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig = {
  // ~/Documents/GitHub has its own lockfiles, so Next infers the workspace root
  // above the repo and Turbopack can't stat files under packages/.
  turbopack: { root: path.resolve(import.meta.dirname, "../..") },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  transpilePackages: ["recharts", "react-smooth", "fast-equals"],
  devIndicators: false,
};

export default nextConfig;

initOpenNextCloudflareForDev();
