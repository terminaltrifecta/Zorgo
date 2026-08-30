import type { NextConfig } from "next";
import path from "path";
import { IMAGE_WIDTHS } from "@zorgo/next/images";

const monorepoRoot = path.resolve(__dirname, "../../..");

const nextConfig: NextConfig = {
	outputFileTracingRoot: monorepoRoot,
	turbopack: {
		root: monorepoRoot,
	},
	transpilePackages: ["@zorgo", "@zorgo-website-core"],
	// Menu item images and the site's own photos in assets/images/ are both
	// resized to a fixed AVIF ladder at prebuild, so nothing needs a runtime
	// optimizer (and no Supabase host in remotePatterns — a custom loader
	// bypasses that check entirely).
	images: {
		loader: "custom",
		loaderFile: "./image-loader.ts",
		// Must mirror the rungs prebuild emits, or Next advertises srcset widths no
		// variant has and the browser picks a candidate narrower than it asked for.
		deviceSizes: [...IMAGE_WIDTHS],
		imageSizes: [],
	},
};

export default nextConfig;
