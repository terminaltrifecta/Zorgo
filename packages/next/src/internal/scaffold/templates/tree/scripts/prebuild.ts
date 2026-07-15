import { writeFileSync, mkdirSync } from 'fs';
import path from 'path';
import { loadEnvConfig } from '@next/env';
import { Menu } from '@zorgo/next';
import { fetchSiteToken } from '../lib/zorgoSiteToken';

loadEnvConfig(process.cwd());

const API_BASE_URL = "http://localhost:3000";

interface FetchArgs {
    franchiseId: number;
    token: string;
}

async function prebuild() {
    console.log("running prebuild script...")

    const token = await fetchSiteToken();
    if (!token) throw new Error("Missing or invalid ZORGO_SITE_SECRET env var");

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

async function styles({ franchiseId, token }: FetchArgs) {
    const stylesResponse = await fetch(`${API_BASE_URL}/franchise-info/styles/${franchiseId}`, {
        headers: { Authorization: `Bearer ${token}` },
    });

    const styles = await stylesResponse.json();

    const outdir = path.join(process.cwd(), `public/styles/`);
    mkdirSync(outdir, { recursive: true });

    writeFileSync(path.join(outdir, 'styles.json'), JSON.stringify(styles, null, 2));
}


prebuild().catch((err: Error) => {
    console.error(err);
    process.exit(1);
})