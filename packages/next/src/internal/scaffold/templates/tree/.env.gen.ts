import type { ScaffoldOptions } from "../types";

export default function generateEnvFile(opts: ScaffoldOptions): string | undefined {
	let content = "";
	// single source of truth for the site's origin — read by both sitemap.ts and robots.ts
	content += `NEXT_PUBLIC_SITE_URL=${opts.projectUrl}\n`;
	if (opts.stripePublishableKey) {
		content += `NEXT_PUBLIC_STRIPE_PUBLIC_KEY=${opts.stripePublishableKey}\n`;
	}
	if (opts.websiteSecret) {
		content += `ZORGO_SITE_SECRET=${opts.websiteSecret}\n`;
	}
	return content;
}
