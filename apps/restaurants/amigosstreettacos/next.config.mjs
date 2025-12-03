/** @type {import('next').NextConfig} */
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig = {
  images: {
    domains: ["picsum.photos"],
  },
  transpilePackages: [
    "recharts",
    "react-smooth",
    "fast-equals",
    "@zorgo",
    "@zorgo-website-core",
    "react-native-web",
    "react-native",
  ],
  webpack: (config) => {
    config.resolve = config.resolve || {};
    config.resolve.symlinks = true;
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      // aliases go here
    };
    return config;
  },
};

export default nextConfig;

// Only initialize Cloudflare dev mode when NOT building for Vercel
if (!process.env.VERCEL) {
  initOpenNextCloudflareForDev();
}
