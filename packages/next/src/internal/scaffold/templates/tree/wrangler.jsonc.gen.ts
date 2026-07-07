import type { ScaffoldOptions } from "../../types";

export default function generateWranglerConfig(opts: ScaffoldOptions): string {
	return JSON.stringify(
		{
			name: opts.projectName,
			main: ".open-next/worker.js",
			compatibility_date: "2024-09-23",
			compatibility_flags: ["nodejs_compat"],
			assets: {
				directory: ".open-next/assets",
				binding: "ASSETS",
			},
		},
		null,
		2,
	);
}
