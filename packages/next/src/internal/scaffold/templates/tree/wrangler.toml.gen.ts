import { SUPABASE_URL, Environments } from "@zorgo/universal/constants";
import type { ScaffoldOptions } from "../../types";

// deployable wrangler.toml modelled on apps/restaurants/zestia/wrangler.toml:
// name + vars + custom-domain routes + observability, so a freshly scaffolded
// site is one `wrangler deploy` away from live. franchise id is derived from
// the site token at prebuild time, so it isn't needed here.
export default function generateWranglerConfig(opts: ScaffoldOptions): string {
	const api = Environments.Production;

	// custom_domain routes need a bare hostname; skip them if projectUrl isn't a
	// parseable absolute URL (e.g. a local/placeholder value)
	let host: string | undefined;
	try {
		host = new URL(opts.projectUrl).hostname;
	} catch {
		host = undefined;
	}

	const routes = host
		? `
[[routes]]
pattern = "${host}"
custom_domain = true

[[routes]]
pattern = "www.${host}"
custom_domain = true
`
		: "";

	return `name = "${opts.projectName}"
main = ".open-next/worker.js"
compatibility_date = "2024-09-23"
compatibility_flags = ["nodejs_compat"]

[assets]
directory = ".open-next/assets"
binding = "ASSETS"

[vars]
NEXT_PUBLIC_SUPABASE_URL = "${SUPABASE_URL}"
NEXT_PUBLIC_API_BASE_URL = "${api}"
NEXT_PUBLIC_ZORGO_API_URL = "${api}"
NEXT_PUBLIC_SITE_URL = "${opts.projectUrl}"
NEXT_PUBLIC_BASE_URL = "${opts.projectUrl}"

[observability]
enabled = true

[observability.logs]
enabled = true
invocation_logs = true
${routes}`;
}
