import type { ScaffoldOptions } from "../../../types";

export default function generateOpengraphImage(opts: ScaffoldOptions): string {
	const projectName = opts.projectName;
	const letter = projectName.charAt(0).toUpperCase();

	return `import { ImageResponse } from "next/og";
import { readFileSync } from "fs";
import { join } from "path";

export const alt = ${JSON.stringify(projectName)};
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Brand palette prebuild drops at public/styles/styles.json. Neutral fallback if
// it's missing so the card still renders.
function loadTheme() {
	try {
		return JSON.parse(
			readFileSync(join(process.cwd(), "public/styles/styles.json"), "utf8"),
		);
	} catch {
		return null;
	}
}

export default function OpengraphImage() {
	const theme = loadTheme();
	const background = theme?.backgroundBase ?? "#171717";
	const foreground = theme?.foreground ?? "#ffffff";
	const badge = theme?.primary ?? "#ffffff";
	const badgeForeground = theme?.primaryForeground ?? "#171717";
	return new ImageResponse(
		(
			<div
				style={{
					width: "100%",
					height: "100%",
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					justifyContent: "center",
					background,
					color: foreground,
				}}
			>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						width: 140,
						height: 140,
						borderRadius: 32,
						background: badge,
						color: badgeForeground,
						fontSize: 84,
						fontWeight: 700,
						marginBottom: 48,
					}}
				>
					${letter}
				</div>
				<div
					style={{
						display: "flex",
						fontSize: 72,
						fontWeight: 700,
						letterSpacing: "-0.02em",
						textAlign: "center",
						padding: "0 80px",
					}}
				>
					${projectName}
				</div>
			</div>
		),
		size,
	);
}
`;
}
