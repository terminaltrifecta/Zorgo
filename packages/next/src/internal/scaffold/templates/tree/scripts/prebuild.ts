import { writeFileSync, mkdirSync } from 'fs';
import path from 'path';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

const API_BASE_URL = "http://localhost:3000";

async function fetchSiteToken(): Promise<string> {
    const secret = process.env.WEBSITE_SECRET;
    if (!secret) throw new Error("Missing WEBSITE_SECRET env var");

    const res = await fetch(`${API_BASE_URL}/auth/site-token`, {
        method: "POST",
        headers: { "x-zorgo-site-secret": secret },
    });
    if (!res.ok) throw new Error(`Failed to fetch site token: ${res.status}`);
    const { token } = await res.json();
    return token;
}

function getFranchiseId(token: string): number {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    return payload.franchise_ids[0];
}

async function prebuild() {
    console.log("running prebuild script...")


    const token = await fetchSiteToken();

    console.log("token:", token);
    const franchiseId = getFranchiseId(token);

    console.log("franchiseId:", franchiseId);

}


async function fetchLogo(franchiseId: number) {
    const res = await fetch(`${process.env.API_URL}/branding/${API_BASE_URL}/logo`);

    if (!res.ok) {
        throw new Error(`Logo fetch failed for ${API_BASE_URL}: ${res.status}`);
    }

    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const outDir = path.join(process.cwd(), `public/assets/${API_BASE_URL}`);
    mkdirSync(outDir, { recursive: true });

    writeFileSync(path.join(outDir, 'logo.png'), buffer);
}


prebuild().catch((err: Error) => {
    console.error(err);
    process.exit(1);
})