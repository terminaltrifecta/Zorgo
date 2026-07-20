import type { ScaffoldOptions } from "../../../types";

// Mirrors icon.tsx.gen.ts but at the 180x180 Apple touch-icon size iOS uses for
// "Add to Home Screen". Kept as its own file because Next.js maps the
// `apple-icon` convention to <link rel="apple-touch-icon"> separately from `icon`.
export default function generateAppleIcon(opts: ScaffoldOptions): string {
	const background = opts.primaryColor ?? "#171717";
	const foreground = opts.backgroundColor ?? "#ffffff";
	const letter = opts.projectName.charAt(0).toUpperCase();

	return `import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
	return new ImageResponse(
		(
			<div
				style={{
					width: "100%",
					height: "100%",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					background: "${background}",
					color: "${foreground}",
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
