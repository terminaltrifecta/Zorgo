import { writeFileSync, mkdirSync } from "fs";
import path from "path";
import { loadEnvConfig } from "@next/env";
import { Menu } from "@zorgo/next";
import { fetchSiteToken } from "../lib/zorgoSiteToken";

loadEnvConfig(process.cwd());

const API_BASE_URL = "http://localhost:3000";

interface FetchArgs {
    franchiseId: number;
    token: string;
}

/* light theme with blue primary*/
const HARDCODED_BRANDING = {
    backgroundBase: "#F5F5F5",
    backgroundElevated: "#FFFFFF",
    backgroundRecessed: "#E6E6E6",
    primary: "#3264FF",
    accent: "#9696FF",
    fontFamily: "Inter", // Google Font family name
};

/* dark theme with red primary
const HARDCODED_BRANDING = {
    backgroundBase: "#1E1E24",
    backgroundElevated: "#32323C",
    backgroundRecessed: "#151519",
    primary: "#FF4B4B",
    accent: "#852727",
    fontFamily: "Merriweather", // Google Font family name
};*/

const FONT_ON_LIGHT = "#0a0a0a";
const FONT_ON_DARK = "#f5f5f5";

/** Off-black on light backgrounds, off-white on dark. */
function deriveFontColor(background: string): string {
    const hex = background.trim().replace(/^#/, "");
    const full =
        hex.length === 3
            ? hex
                  .split("")
                  .map((c) => c + c)
                  .join("")
            : hex;
    if (full.length !== 6 || Number.isNaN(Number.parseInt(full, 16))) {
        return FONT_ON_LIGHT;
    }
    const r = Number.parseInt(full.slice(0, 2), 16);
    const g = Number.parseInt(full.slice(2, 4), 16);
    const b = Number.parseInt(full.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? FONT_ON_LIGHT : FONT_ON_DARK;
}

async function prebuild() {
    console.log("running prebuild script...");

    const token = await fetchSiteToken();
    if (!token) throw new Error("Missing or invalid ZORGO_SITE_SECRET env var");

    const payload = JSON.parse(
        Buffer.from(token.split(".")[1], "base64url").toString(),
    );
    const franchiseId = payload.franchise_ids[0];

    await Promise.all([
        logo({ franchiseId, token }).catch((err) =>
            console.error("logo failed:", err),
        ),
        menu({ franchiseId, token }).catch((err) =>
            console.error("menu failed:", err),
        ),
        hours({ franchiseId, token }).catch((err) =>
            console.error("hours failed:", err),
        ),
        styles().catch((err) => console.error("styles failed:", err)),
    ]);

    console.log("prebuild script completed");
}

async function logo({ franchiseId, token }: FetchArgs) {
    const logoResponse = await fetch(
        `${API_BASE_URL}/franchise-info/logo/${franchiseId}`,
        {
            headers: { Authorization: `Bearer ${token}` },
        },
    );

    const arrayBuffer = await logoResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const outDir = path.join(process.cwd(), `public/images/`);

    mkdirSync(outDir, { recursive: true });

    writeFileSync(path.join(outDir, "logo.png"), buffer);
    writeFileSync(path.join(outDir, "logo.jpg"), buffer);
}

async function menu({ franchiseId, token }: FetchArgs) {
    const menuResponse = await fetch(
        `${API_BASE_URL}/franchise-info/menu/${franchiseId}`,
        {
            headers: { Authorization: `Bearer ${token}` },
        },
    );

    const menu: Menu = await menuResponse.json();

    const outDir = path.join(process.cwd(), `public/menu/`);
    mkdirSync(outDir, { recursive: true });

    writeFileSync(
        path.join(outDir, "menu.json"),
        JSON.stringify(menu, null, 2),
    );
}

async function hours({ franchiseId, token }: FetchArgs) {
    const hoursResponse = await fetch(
        `${API_BASE_URL}/franchise-info/hours/${franchiseId}`,
        {
            headers: { Authorization: `Bearer ${token}` },
        },
    );

    const hours = await hoursResponse.json();
}

function buildGlobalsCss(branding: typeof HARDCODED_BRANDING): string {
    const fontFamilyParam = branding.fontFamily.replace(/ /g, "+");
    const foreground = deriveFontColor(branding.backgroundBase);
    const primaryForeground = deriveFontColor(branding.primary);
    const accentForeground = deriveFontColor(branding.accent);

    return `@import url("https://fonts.googleapis.com/css2?family=${fontFamilyParam}:wght@400;700&display=swap");
@import "tailwindcss";

:root {
  --background: ${branding.backgroundBase};
  --background-elevated: ${branding.backgroundElevated};
  --background-recessed: ${branding.backgroundRecessed};
  --foreground: ${foreground};
  --primary: ${branding.primary};
  --primary-foreground: ${primaryForeground};
  --accent: ${branding.accent};
  --accent-foreground: ${accentForeground};
  --font-sans: "${branding.fontFamily}", sans-serif;
}

@theme inline {
  --color-background: var(--background);
  --color-background-elevated: var(--background-elevated);
  --color-background-recessed: var(--background-recessed);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --font-sans: var(--font-sans);
}
`;
}

async function styles() {
    const branding = HARDCODED_BRANDING;

    const stylesDir = path.join(process.cwd(), `public/styles/`);
    mkdirSync(stylesDir, { recursive: true });
    writeFileSync(
        path.join(stylesDir, "styles.json"),
        JSON.stringify(branding, null, 2),
    );

    writeFileSync(
        path.join(process.cwd(), "app", "globals.css"),
        buildGlobalsCss(branding),
    );
}

prebuild().catch((err: Error) => {
    console.error(err);
    process.exit(1);
});
