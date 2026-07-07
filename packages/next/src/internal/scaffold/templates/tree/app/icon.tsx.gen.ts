import type { ScaffoldOptions } from "../../../types";

export default function generateIcon(opts: ScaffoldOptions): string {
	const background = opts.primaryColor ?? "#171717";
	const foreground = opts.backgroundColor ?? "#ffffff";
	const letter = opts.projectName.charAt(0).toUpperCase();

	return `import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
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
					fontSize: 20,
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
