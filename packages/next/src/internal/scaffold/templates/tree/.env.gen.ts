import { SUPABASE_URL } from "@zorgo/universal/constants";
import type { ScaffoldOptions } from "../../types";

// .env is the single source of truth for this site. Everything that varies per
// project (which API environment, the site URL, the worker name) lives here;
// scripts/prebuild.ts reads these back to regenerate wrangler.toml on every
// build, so wrangler.toml is a build artifact — edit .env, not it.
export default function generateEnvFile(opts: ScaffoldOptions): string {
	const lines = [
		// which Zorgo API this site talks to (an Environments enum value). read by
		// @zorgo constants (client), scripts/prebuild.ts, and lib/zorgoSiteToken.ts.
		`NEXT_PUBLIC_API_BASE_URL=${opts.apiBaseUrl}`,
		// the site's own origin — read by sitemap.ts, robots.ts, layout, stores.
		`NEXT_PUBLIC_SITE_URL=${opts.projectUrl}`,
		`NEXT_PUBLIC_BASE_URL=${opts.projectUrl}`,
		`NEXT_PUBLIC_SUPABASE_URL=${SUPABASE_URL}`,
		// worker name for the generated wrangler.toml.
		`ZORGO_PROJECT_NAME=${opts.projectName}`,
	];
	if (opts.stripePublishableKey) {
		lines.push(`NEXT_PUBLIC_STRIPE_PUBLIC_KEY=${opts.stripePublishableKey}`);
	}
	if (opts.websiteSecret) {
		lines.push(`ZORGO_SITE_SECRET=${opts.websiteSecret}`);
	}
	return lines.join("\n") + "\n";
}
