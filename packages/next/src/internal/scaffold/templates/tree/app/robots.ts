import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
	// || (not ??) so an empty NEXT_PUBLIC_SITE_URL (site piloted before its URL is
	// set) falls back instead of producing a bare "/sitemap.xml".
	const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
	return {
		rules: { userAgent: "*", allow: "/", disallow: ["/api", "/order"] },
		sitemap: `${baseUrl}/sitemap.xml`,
	};
}
