import type { ScaffoldOptions } from "../../../types";

// Mirrors icon.tsx.gen.ts but at the 180x180 Apple touch-icon size iOS uses for
// "Add to Home Screen". Kept as its own file because Next.js maps the
// `apple-icon` convention to <link rel="apple-touch-icon"> separately from `icon`.
export default function generateAppleIcon(opts: ScaffoldOptions): string {
	const letter = opts.projectName.charAt(0).toUpperCase();

	return `import { ImageResponse } from "next/og";
import { readFileSync } from "fs";
import { join } from "path";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Brand palette prebuild drops at public/styles/styles.json. Neutral fallback if
// it's missing so the icon still renders.
function loadTheme() {
	try {
		return JSON.parse(
			readFileSync(join(process.cwd(), "public/styles/styles.json"), "utf8"),
		);
	} catch {
		return null;
	}
}

export default function AppleIcon() {
	const theme = loadTheme();
	const background = theme?.primary ?? "#171717";
	const foreground = theme?.primaryForeground ?? "#ffffff";
	return new ImageResponse(
		(
			<div
				style={{
					width: "100%",
					height: "100%",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					background,
					color: foreground,
					fontSize: 112,
					fontWeight: 700,
				}}
			>
				${letter}
			</div>
		),
		size,
	);
}
`;
}
