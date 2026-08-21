import { PINNED_VERSIONS, DEV_DEPENDENCIES } from "../../../config-registry";
import type { ScaffoldOptions } from "../../types";

export default function generatePackageJson(opts: ScaffoldOptions): string {
	return JSON.stringify(
		{
			name: opts.projectName,
			version: "1.0.0",
			private: true,
			scripts: {
				"dev": "tsx scripts/prebuild.ts && next dev",
				"dev:no-prebuild": "next dev",
				"prebuild": "tsx scripts/prebuild.ts",
				"build": "tsx scripts/prebuild.ts && next build",
				"cloudflare:deploy":
					"tsx scripts/prebuild.ts && opennextjs-cloudflare build && wrangler deploy",
				"cloudflare:deploy:staging":
					"tsx scripts/prebuild.ts && opennextjs-cloudflare build && wrangler deploy --env staging",
				"preview":
					"tsx scripts/prebuild.ts && opennextjs-cloudflare build && wrangler dev",
				"preview:staging":
					"tsx scripts/prebuild.ts && opennextjs-cloudflare build && wrangler dev --env staging",
			},
			dependencies: PINNED_VERSIONS,
			devDependencies: DEV_DEPENDENCIES,
		},
		null,
		2,
	);
}
