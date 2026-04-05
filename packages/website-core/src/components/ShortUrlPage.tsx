"use client";

import React, { useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useCart } from "../hooks/useCart";

/**
 * Drop-in page component for /s/[slug] (or config.shortUrlPath) routes.
 * Resolves a shortened URL, hydrates the cart, and redirects.
 *
 * Usage in each site's app/s/[slug]/page.tsx:
 *   export { ShortUrlPage as default } from "@zorgo-website-core";
 */
export function ShortUrlPage() {
	const { slug } = useParams<{ slug: string }>();
	const router = useRouter();
	const { resolveShortUrl } = useCart();

	useEffect(() => {
		if (!slug) return;
		resolveShortUrl(slug).then((ok) => {
			router.replace(ok ? "/cart" : "/");
		});
	}, [slug, resolveShortUrl]);

	return <p>Loading…</p>;
}
