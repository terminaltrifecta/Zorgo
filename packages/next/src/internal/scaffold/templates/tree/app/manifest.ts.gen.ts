import type { ScaffoldOptions } from "../../../types";

export default function generateManifest(opts: ScaffoldOptions): string {
	const name = opts.projectName;

	return `import type { MetadataRoute } from "next";
import { readFileSync } from "fs";
import { join } from "path";

// Brand palette prebuild drops at public/styles/styles.json. Neutral fallback if
// it's missing.
function loadTheme() {
	try {
		return JSON.parse(
			readFileSync(join(process.cwd(), "public/styles/styles.json"), "utf8"),
		);
	} catch {
		return null;
	}
}

export default function manifest(): MetadataRoute.Manifest {
	const theme = loadTheme();
	return {
		name: ${JSON.stringify(name)},
		short_name: ${JSON.stringify(name)},
		description: ${JSON.stringify(`Order online from ${name}.`)},
		start_url: "/",
		display: "standalone",
		background_color: theme?.backgroundBase ?? "#ffffff",
		theme_color: theme?.primary ?? "#171717",
		icons: [
			{ src: "/icon/192", sizes: "192x192", type: "image/png" },
			{ src: "/icon/512", sizes: "512x512", type: "image/png" },
		],
	};
}
`;
}
