import type { MetadataRoute } from "next";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const APP_DIR = join(process.cwd(), "app");
const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// ponytail: walks app/ for page.tsx files instead of a hand-maintained route list,
// so the sitemap can't drift from what's actually deployed. dynamic segments (e.g.
// [slug]) are skipped since their real URLs depend on content this scaffold doesn't
// have; add those routes separately once that data exists.
function findRoutes(dir: string, segment: string): string[] {
	const routes: string[] = [];
	if (existsSync(join(dir, "page.tsx"))) routes.push(segment || "/");

	for (const entry of readdirSync(dir)) {
		if (entry.startsWith("_") || entry === "api" || entry.startsWith("[")) continue;

		const fullPath = join(dir, entry);
		if (!statSync(fullPath).isDirectory()) continue;

		const isGroup = entry.startsWith("(") && entry.endsWith(")");
		routes.push(...findRoutes(fullPath, isGroup ? segment : `${segment}/${entry}`));
	}

	return routes;
}

export default function sitemap(): MetadataRoute.Sitemap {
	const lastModified = new Date();
	return findRoutes(APP_DIR, "").map((route) => ({
		url: `${BASE_URL}${route}`,
		lastModified,
	}));
}
