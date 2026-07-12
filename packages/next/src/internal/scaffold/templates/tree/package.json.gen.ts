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
				"build": "next build",
				"cloudflare:deploy": "opennextjs-cloudflare build && wrangler deploy",
				"preview": "opennextjs-cloudflare build && wrangler dev",
			},
			dependencies: PINNED_VERSIONS,
			devDependencies: DEV_DEPENDENCIES,
		},
		null,
		2,
	);
}
