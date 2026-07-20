import type { ScaffoldOptions } from "../../../types";

// Web app manifest → enables "Add to Home Screen" / standalone launch. Icons
// point at the /icon/<size> routes the icon.tsx generator emits.
export default function generateManifest(opts: ScaffoldOptions): string {
	const name = opts.projectName;
	const themeColor = opts.primaryColor ?? "#171717";
	const backgroundColor = opts.backgroundColor ?? "#ffffff";

	return `import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
	return {
		name: ${JSON.stringify(name)},
		short_name: ${JSON.stringify(name)},
		description: ${JSON.stringify(`Order online from ${name}.`)},
		start_url: "/",
		display: "standalone",
		background_color: ${JSON.stringify(backgroundColor)},
		theme_color: ${JSON.stringify(themeColor)},
		icons: [
			{ src: "/icon/192", sizes: "192x192", type: "image/png" },
			{ src: "/icon/512", sizes: "512x512", type: "image/png" },
		],
	};
}
`;
}
