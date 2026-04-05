"use client";

import { useBrandingCSS } from "@/hooks/use-branding-css";

/**
 * Applies franchise branding to CSS custom properties when mounted.
 * Mount once at app root (e.g. in layout).
 */
export function BrandingInjector() {
	useBrandingCSS();
	return null;
}
