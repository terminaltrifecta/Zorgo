import type { ScaffoldOptions } from "../types";

export default function generateEnvFile(opts: ScaffoldOptions): string | undefined {
	let content = "";
	if (opts.stripeSecretKey) {
		content += `STRIPE_SECRET_KEY=${opts.stripeSecretKey}\n`;
	}
	if (opts.websiteSecretKey) {
		content += `WEBSITE_SECRET_KEY=${opts.websiteSecretKey}\n`;
	}
	return content;
}
