import type { MetadataRoute } from "next";
import { menuItemSlug } from "@zorgo/next/slugs";
import { menu } from "../lib/generated/menu";

// || (not ??) so an empty NEXT_PUBLIC_SITE_URL (site piloted before its URL is
// set) falls back instead of producing relative, unqualified sitemap URLs.
const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

// Indexable static pages. Add a route here when you add a page you want crawled.
// Deliberately excludes /checkout (transactional, not indexable).
const STATIC_ROUTES = ["/", "/menu", "/locations", "/privacy", "/terms"];

// [slug] item pages come from the prebuilt menu — the same data + slug fn that
// generateStaticParams uses in app/menu/[slug]/page.tsx, so this stays 1:1 with
// the pages Next actually generates.
function menuItemRoutes(): string[] {
	return menu.items.map(
		(item) => `/menu/${menuItemSlug(item.name, item.base_item_id)}`,
	);
}

export default function sitemap(): MetadataRoute.Sitemap {
	const routes = [...STATIC_ROUTES, ...menuItemRoutes()];
	return routes.map((route) => ({
		url: `${BASE_URL}${route}`,
		lastModified: new Date(),
	}));
}
