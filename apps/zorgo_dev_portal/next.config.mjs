/** @type {import('next').NextConfig} */
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig = {
  devIndicators: false,
};

export default nextConfig;

initOpenNextCloudflareForDev();
