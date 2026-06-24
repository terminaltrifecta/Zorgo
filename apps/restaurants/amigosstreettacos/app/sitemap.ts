import type { MetadataRoute } from "next";
import { getBaseMenuSlugRecordsByApiKey } from "@zorgo";

export const dynamic = "force-dynamic";

const BASE_URL = "https://amigosstreettacos.net";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const lastModified = new Date();
	const menuItems = await getBaseMenuSlugRecordsByApiKey(undefined, {
		assertUniqueSlugs: false,
	});

	return [
		{ url: BASE_URL, lastModified },
		{ url: `${BASE_URL}/menu`, lastModified },
		{ url: `${BASE_URL}/about`, lastModified },
		{ url: `${BASE_URL}/locations`, lastModified },
		{ url: `${BASE_URL}/cart`, lastModified },
		{ url: `${BASE_URL}/privacy`, lastModified },
		{ url: `${BASE_URL}/terms`, lastModified },
		...menuItems.map((item) => ({
			url: `${BASE_URL}/menu/${item.baseItemId}`,
			lastModified,
		})),
	];
}
