import type { ScaffoldOptions } from "../../../types";

export default function generateOpengraphImage(opts: ScaffoldOptions): string {
	const background = opts.backgroundColor ?? "#171717";
	// accent is the brand's primary; it's assumed to contrast with the
	// background (same contract the icon generator relies on), so it doubles
	// as the page's title color and the badge fill
	const accent = opts.primaryColor ?? "#ffffff";
	const projectName = opts.projectName;

	return `import { ImageResponse } from "next/og";

export const alt = ${JSON.stringify(projectName)};
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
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
					background: "${background}",
					color: "${accent}",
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
						background: "${accent}",
						color: "${background}",
						fontSize: 84,
						fontWeight: 700,
						marginBottom: 48,
					}}
				>
					${projectName.charAt(0).toUpperCase()}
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
