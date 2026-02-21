"use client";

import { useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useZorgo } from "./ZorgoProvider";

/**
 * Drop-in page component for /s/[slug] routes.
 * Resolves a shortened URL, hydrates the cart, and redirects.
 *
 * Usage in each site's app/s/[slug]/page.tsx:
 *   export { ShortUrlPage as default } from "@zorgo-website-core";
 */
export function ShortUrlPage() {
	const { slug } = useParams<{ slug: string }>();
	const router = useRouter();
	const zorgo = useZorgo();

	useEffect(() => {
		if (!slug) return;
		zorgo.cart.resolveShortUrl(slug).then((ok) => {
			router.replace(ok ? "/cart" : "/");
		});
	}, [slug]);

	return <p>Loading…</p>;
}
