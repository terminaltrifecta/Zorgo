import type { ScaffoldOptions } from "../../../types";

export default function generateIcon(opts: ScaffoldOptions): string {
	const letter = opts.projectName.charAt(0).toUpperCase();

	return `import { ImageResponse } from "next/og";
import { readFileSync } from "fs";
import { join } from "path";

// One PNG per size: 32 for the browser tab/favicon, 192 & 512 for the web
// manifest (PWA install). generateImageMetadata gives each a stable /icon/<id> URL
// the manifest references, and all three are prerendered at build.
export function generateImageMetadata() {
	return [
		{ id: "32", size: { width: 32, height: 32 }, contentType: "image/png" },
		{ id: "192", size: { width: 192, height: 192 }, contentType: "image/png" },
		{ id: "512", size: { width: 512, height: 512 }, contentType: "image/png" },
	];
}

// Brand palette prebuild drops at public/styles/styles.json. Neutral fallback if
// it's missing so the icon still renders. primary is the badge fill.
function loadTheme() {
	try {
		return JSON.parse(
			readFileSync(join(process.cwd(), "public/styles/styles.json"), "utf8"),
		);
	} catch {
		return null;
	}
}

// Prebuild drops the franchise logo at public/images/logo.png. Use it as the
// icon when it's a real image; the magic-byte sniff both picks the data-URI mime
// and rejects a 404 JSON body (no logo) so we cleanly fall back to the letter.
function loadLogo(): string | null {
	try {
		const buf = readFileSync(join(process.cwd(), "public/images/logo.png"));
		const mime =
			buf[0] === 0x89 && buf[1] === 0x50
				? "image/png"
				: buf[0] === 0xff && buf[1] === 0xd8
					? "image/jpeg"
					: null;
		if (!mime) return null;
		return \`data:\${mime};base64,\${buf.toString("base64")}\`;
	} catch {
		return null;
	}
}

export default async function Icon({ id }: { id: Promise<string> }) {
	const dimension = Number(await id);
	const logo = loadLogo();
	const theme = loadTheme();
	const background = theme?.primary ?? "#171717";
	const foreground = theme?.primaryForeground ?? "#ffffff";
	return new ImageResponse(
		logo ? (
			<img
				src={logo}
				width={dimension}
				height={dimension}
				style={{ objectFit: "contain" }}
			/>
		) : (
			<div
				style={{
					width: "100%",
					height: "100%",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					background,
					color: foreground,
					fontSize: dimension * 0.625,
					fontWeight: 700,
				}}
			>
				${letter}
			</div>
		),
		{ width: dimension, height: dimension },
	);
}
`;
}
