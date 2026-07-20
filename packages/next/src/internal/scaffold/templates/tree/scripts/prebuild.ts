import { writeFileSync, mkdirSync } from "fs";
import path from "path";
import { loadEnvConfig } from "@next/env";
import { Menu } from "@zorgo/next";
import { buildRestaurantJsonLd } from "@zorgo/next/seo";
import { fetchSiteToken } from "../lib/zorgoSiteToken";

loadEnvConfig(process.cwd());

const API_BASE_URL = "http://localhost:3000";

/*
todo list:
1. make api base url threaded from the cli args for which env to use
2. remove hardcoded stuff, migrate database so branding is pulled live
3. bring color functions out into their own utility file
*/

interface FetchArgs {
    franchiseId: number;
    token: string;
}

/* light theme with blue primary */
const HARDCODED_BRANDING = {
    backgroundBase: "#F5F5F5",
    primary: "#3264FF",
    accent: "#9696FF",
    fontFamily: "Inter", // Google Font family name
};

/* dark theme with red primary
const HARDCODED_BRANDING = {
    backgroundBase: "#1E1E24",
    primary: "#FF4B4B",
    accent: "#852727",
    fontFamily: "Merriweather", // Google Font family name
};*/

/* shaved ice restuarant example
const HARDCODED_BRANDING = {
    backgroundBase: "#ABDCD4",
    primary: "#EB695A",
    accent: "#FFFFFF",
    fontFamily: "Oswald", // Google Font family name
};*/

const FONT_ON_LIGHT = "#0a0a0a";
const FONT_ON_DARK = "#f5f5f5";
/** Neutral channel delta toward white (elevated) / black (recessed). */
const BACKGROUND_SURFACE_DELTA = 15;
/**
 * Max warm/cool bias via R↔B trade (full strength on light bases).
 * Scaled down by luminance so darker colors shift less.
 */
const BACKGROUND_TEMPERATURE_BIAS = 8;

function parseHexRgb(
    background: string,
): { r: number; g: number; b: number } | null {
    const hex = background.trim().replace(/^#/, "");
    const full =
        hex.length === 3
            ? hex
                  .split("")
                  .map((c) => c + c)
                  .join("")
            : hex;
    if (full.length !== 6 || Number.isNaN(Number.parseInt(full, 16))) {
        return null;
    }
    return {
        r: Number.parseInt(full.slice(0, 2), 16),
        g: Number.parseInt(full.slice(2, 4), 16),
        b: Number.parseInt(full.slice(4, 6), 16),
    };
}

function toHex({ r, g, b }: { r: number; g: number; b: number }): string {
    return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

function relativeLuminance({
    r,
    g,
    b,
}: {
    r: number;
    g: number;
    b: number;
}): number {
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Temperature bias scaled by luminance; max on light bases, near-zero on dark. */
function temperatureBiasFor({
    r,
    g,
    b,
}: {
    r: number;
    g: number;
    b: number;
}): number {
    return Math.round(
        BACKGROUND_TEMPERATURE_BIAS * relativeLuminance({ r, g, b }),
    );
}

/** Off-black on light backgrounds, off-white on dark. */
function deriveFontColor(background: string): string {
    const rgb = parseHexRgb(background);
    if (!rgb) return FONT_ON_LIGHT;
    return relativeLuminance(rgb) > 0.5 ? FONT_ON_LIGHT : FONT_ON_DARK;
}

/** Lighter, slightly warmer surface (cards, raised panels) from backgroundBase. */
function deriveElevatedBackground(background: string): string {
    const rgb = parseHexRgb(background);
    if (!rgb) return background;
    const bias = temperatureBiasFor(rgb);
    const warm = Math.round(bias / 4);
    return toHex({
        r: Math.min(255, rgb.r + BACKGROUND_SURFACE_DELTA + warm),
        g: Math.min(255, rgb.g + BACKGROUND_SURFACE_DELTA),
        b: Math.min(255, rgb.b + BACKGROUND_SURFACE_DELTA - bias),
    });
}

/** Darker, slightly cooler surface (wells, inset areas) from backgroundBase. */
function deriveRecessedBackground(background: string): string {
    const rgb = parseHexRgb(background);
    if (!rgb) return background;
    const bias = temperatureBiasFor(rgb);
    const cool = Math.round(bias / 4);
    return toHex({
        r: Math.max(0, rgb.r - BACKGROUND_SURFACE_DELTA - cool),
        g: Math.max(0, rgb.g - BACKGROUND_SURFACE_DELTA),
        b: Math.max(0, rgb.b - BACKGROUND_SURFACE_DELTA + bias),
    });
}

async function prebuild() {
    console.log("running prebuild script...");

    const token = await fetchSiteToken();
    if (!token) throw new Error("Missing or invalid ZORGO_SITE_SECRET env var");

    const payload = JSON.parse(
        Buffer.from(token.split(".")[1], "base64url").toString(),
    );
    const franchiseId = payload.franchise_ids[0];

    // menu + franchise feed the JSON-LD; a menu failure must break the build
    // loudly (it's imported for SSR), not silently ship a missing/empty menu.ts.
    const [menuData] = await Promise.all([
        menu({ franchiseId, token }),
        logo({ franchiseId, token }).catch((err) =>
            console.error("logo failed:", err),
        ),
        hours({ franchiseId, token }).catch((err) =>
            console.error("hours failed:", err),
        ),
        styles().catch((err) => console.error("styles failed:", err)),
    ]);

    await jsonLd({ franchiseId, token }, menuData).catch((err) =>
        console.error("jsonLd failed:", err),
    );

    console.log("prebuild script completed");
}

async function logo({ franchiseId, token }: FetchArgs) {
    const logoResponse = await fetch(
        `${API_BASE_URL}/franchise-info/logo/${franchiseId}`,
        {
            headers: { Authorization: `Bearer ${token}` },
        },
    );

    // 404 (no logo) returns a JSON body — don't persist it as logo.png, or the
    // icon/OG image would render an error blob instead of falling back.
    if (!logoResponse.ok) return;

    const arrayBuffer = await logoResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const outDir = path.join(process.cwd(), `public/images/`);

    mkdirSync(outDir, { recursive: true });

    writeFileSync(path.join(outDir, "logo.png"), buffer);
    writeFileSync(path.join(outDir, "logo.jpg"), buffer);
}

async function menu({ franchiseId, token }: FetchArgs): Promise<Menu> {
    const menuResponse = await fetch(
        `${API_BASE_URL}/franchise-info/menu/${franchiseId}`,
        {
            headers: { Authorization: `Bearer ${token}` },
        },
    );

    if (!menuResponse.ok) {
        throw new Error(
            `menu fetch failed ${menuResponse.status}: ${await menuResponse.text()}`,
        );
    }

    const menu: Menu = (await menuResponse.json()).data;

    if (!Array.isArray(menu?.items)) {
        throw new Error(
            `menu response missing items[]: ${JSON.stringify(menu).slice(0, 200)}`,
        );
    }

    const outDir = path.join(process.cwd(), `lib/generated/`);
    mkdirSync(outDir, { recursive: true });

    // typed module so consumers get Menu-checked imports instead of an
    // untyped runtime fetch of menu.json.
    writeFileSync(
        path.join(outDir, "menu.ts"),
        `// AUTO-GENERATED by scripts/prebuild.ts — do not edit.\n` +
            `import type { Menu } from "@zorgo/next";\n\n` +
            `export const menu: Menu = ${JSON.stringify(menu, null, 2)};\n`,
    );

    return menu;
}

// franchise row (name, site_url) -> Restaurant JSON-LD, written as a typed
// module the layout imports and drops into <head>.
async function jsonLd({ franchiseId, token }: FetchArgs, menu: Menu) {
    const res = await fetch(
        `${API_BASE_URL}/franchise-info/franchise/${franchiseId}`,
        { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!res.ok) {
        throw new Error(
            `franchise fetch failed ${res.status}: ${await res.text()}`,
        );
    }
    const franchise = (await res.json()).data;
    const url: string | undefined = franchise.site_url;

    const data = buildRestaurantJsonLd(menu, {
        name: franchise.name,
        url,
        image: url ? `${url}/images/logo.png` : undefined,
    });

    const outDir = path.join(process.cwd(), `lib/generated/`);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(
        path.join(outDir, "jsonld.ts"),
        `// AUTO-GENERATED by scripts/prebuild.ts — do not edit.\n` +
            `export const restaurantJsonLd = ${JSON.stringify(data, null, 2)};\n`,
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
    const backgroundElevated = deriveElevatedBackground(
        branding.backgroundBase,
    );
    const backgroundRecessed = deriveRecessedBackground(
        branding.backgroundBase,
    );

    return `
@import url("https://fonts.googleapis.com/css2?family=${fontFamilyParam}:wght@400;700&display=swap");
@import "tailwindcss";
/* Tailwind v4 skips node_modules; @zorgo/next ships un-obfuscated components so
   their class names are scannable here. */
@source "../node_modules/@zorgo/next/dist/components.mjs";

:root {
  --background: ${branding.backgroundBase};
  --background-elevated: ${backgroundElevated};
  --background-recessed: ${backgroundRecessed};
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

@layer base {
  button,
  [type="button"],
  [type="submit"],
  [type="reset"] {
    cursor: pointer;
  }

  button:disabled,
  [type="button"]:disabled,
  [type="submit"]:disabled,
  [type="reset"]:disabled {
    cursor: not-allowed;
  }
}
`;
}

async function styles() {
    const branding = {
        ...HARDCODED_BRANDING,
        backgroundElevated: deriveElevatedBackground(
            HARDCODED_BRANDING.backgroundBase,
        ),
        backgroundRecessed: deriveRecessedBackground(
            HARDCODED_BRANDING.backgroundBase,
        ),
    };

    const stylesDir = path.join(process.cwd(), `public/styles/`);
    mkdirSync(stylesDir, { recursive: true });
    writeFileSync(
        path.join(stylesDir, "styles.json"),
        JSON.stringify(branding, null, 2),
    );

    writeFileSync(
        path.join(process.cwd(), "app", "globals.css"),
        buildGlobalsCss(HARDCODED_BRANDING),
    );
}

prebuild().catch((err: Error) => {
    console.error(err);
    process.exit(1);
});
