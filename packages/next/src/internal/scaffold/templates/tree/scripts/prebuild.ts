import { writeFileSync, mkdirSync } from 'fs';
import path from 'path';
import { loadEnvConfig } from '@next/env';
import { Menu } from '@zorgo/universal';

loadEnvConfig(process.cwd());

const API_BASE_URL = "http://localhost:3000";

interface FetchArgs {
    franchiseId: number;
    token: string;
}

interface BrandingStyles {
    primary_color?: string;
    accent_color?: string;
    background_color?: string;
    text_color?: string;
    primary_text?: string;
    accent_text?: string;
    background_text?: string;
}

const DEFAULT_COLORS = {
    primary: "#171717",
    accent: "#9943E9",
    background: "#ffffff",
    foreground: "#0a0a0a",
    primaryForeground: "#ffffff",
    accentForeground: "#ffffff",
};

async function fetchSiteToken(secret: string): Promise<string> {

    const res = await fetch(`${API_BASE_URL}/auth/site-token`, {
        method: "POST",
        headers: { "x-zorgo-site-secret": secret },
    });
    if (!res.ok) throw new Error(`Failed to fetch site token: ${res.status}`);
    const { token } = await res.json();
    return token;
}


async function prebuild() {
    console.log("running prebuild script...")

    const secret = process.env.WEBSITE_SECRET;
    if (!secret) throw new Error("Missing WEBSITE_SECRET env var");

    const token = await fetchSiteToken(secret);
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    const franchiseId = payload.franchise_ids[0];


    await Promise.all([
        logo({ franchiseId, token }).catch((err) => console.error("logo failed:", err)),
        menu({ franchiseId, token }).catch((err) => console.error("menu failed:", err)),
        hours({ franchiseId, token }).catch((err) => console.error("hours failed:", err)),
        styles({ franchiseId, token }).catch((err) => console.error("styles failed:", err)),
    ]);

    console.log("prebuild script completed");
}

async function logo({ franchiseId, token }: FetchArgs) {
    const logoResponse = await fetch(`${API_BASE_URL}/franchise-info/logo/${franchiseId}`, {
        headers: { Authorization: `Bearer ${token}` },
    });

    const arrayBuffer = await logoResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const outDir = path.join(process.cwd(), `public/images/`);

    mkdirSync(outDir, { recursive: true });

    writeFileSync(path.join(outDir, 'logo.png'), buffer);
    writeFileSync(path.join(outDir, 'logo.jpg'), buffer);

}

async function menu({ franchiseId, token }: FetchArgs) {
    const menuResponse = await fetch(`${API_BASE_URL}/franchise-info/menu/${franchiseId}`, {
        headers: { Authorization: `Bearer ${token}` },
    });

    const menu: Menu = await menuResponse.json();

    const outDir = path.join(process.cwd(), `public/menu/`);
    mkdirSync(outDir, { recursive: true });

    writeFileSync(path.join(outDir, 'menu.json'), JSON.stringify(menu, null, 2));
}

async function hours({ franchiseId, token }: FetchArgs) {
    const hoursResponse = await fetch(`${API_BASE_URL}/franchise-info/hours/${franchiseId}`, {
        headers: { Authorization: `Bearer ${token}` },
    });

    const hours = await hoursResponse.json();
}

function buildGlobalsCss(branding: BrandingStyles): string {
    const primary = branding.primary_color ?? DEFAULT_COLORS.primary;
    const accent = branding.accent_color ?? DEFAULT_COLORS.accent;
    const background = branding.background_color ?? DEFAULT_COLORS.background;
    const foreground =
        branding.text_color ?? branding.background_text ?? DEFAULT_COLORS.foreground;
    const primaryForeground = branding.primary_text ?? DEFAULT_COLORS.primaryForeground;
    const accentForeground = branding.accent_text ?? DEFAULT_COLORS.accentForeground;

    return `@import "tailwindcss";

:root {
  --background: ${background};
  --foreground: ${foreground};
  --primary: ${primary};
  --primary-foreground: ${primaryForeground};
  --accent: ${accent};
  --accent-foreground: ${accentForeground};
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}
`;
}

async function styles({ franchiseId, token }: FetchArgs) {
    const stylesResponse = await fetch(`${API_BASE_URL}/franchise-info/styles/${franchiseId}`, {
        headers: { Authorization: `Bearer ${token}` },
    });

    if (!stylesResponse.ok) {
        throw new Error(`Failed to fetch styles: ${stylesResponse.status}`);
    }

    const payload = await stylesResponse.json();
    const branding: BrandingStyles = payload?.data ?? payload;
    if (!branding || typeof branding !== "object") {
        throw new Error("Styles response missing branding data");
    }

    const stylesDir = path.join(process.cwd(), `public/styles/`);
    mkdirSync(stylesDir, { recursive: true });
    writeFileSync(path.join(stylesDir, 'styles.json'), JSON.stringify(branding, null, 2));

    writeFileSync(
        path.join(process.cwd(), "app", "globals.css"),
        buildGlobalsCss(branding),
    );
}


prebuild().catch((err: Error) => {
    console.error(err);
    process.exit(1);
})
