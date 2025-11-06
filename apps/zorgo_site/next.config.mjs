/** @type {import('next').NextConfig} */
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig = {
  images: {
    domains: ["picsum.photos"],
  },
  transpilePackages: ["recharts", "react-smooth", "fast-equals"],
  async redirects() {
    return [
      {
        source: '/dashboard',
        destination: '/receipts',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;

initOpenNextCloudflareForDev();
