import type { ScaffoldOptions } from "../types";

export default function generateEnvFile(opts: ScaffoldOptions): string | undefined {
	let content = "";
	if (opts.stripePublishableKey) {
		content += `NEXT_PUBLIC_STRIPE_PUBLIC_KEY=${opts.stripePublishableKey}\n`;
	}
	if (opts.websiteSecret) {
		content += `ZORGO_SITE_SECRET=${opts.websiteSecret}\n`;
	}
	return content;
}
