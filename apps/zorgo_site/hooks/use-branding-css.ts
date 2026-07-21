"use client";

import { useEffect } from "react";
import { BrandingStore } from "@zorgo";

/**
 * Applies franchise branding to CSS custom properties on document.documentElement
 * so that Tailwind semantic tokens (--primary, --accent, etc.) use franchise colors.
 */
export function useBrandingCSS() {
	const branding = BrandingStore((state) => state.branding);

	useEffect(() => {
		const root = typeof document !== "undefined" ? document.documentElement : null;
		if (!root) return;

		root.style.setProperty("--primary", branding.primary);
		root.style.setProperty("--primary-foreground", branding.primaryForeground ?? null);
		root.style.setProperty("--accent", branding.accent);
		root.style.setProperty("--accent-foreground", branding.accentForeground ?? null);
		root.style.setProperty("--sidebar-primary", branding.accent);
		root.style.setProperty("--sidebar-primary-foreground", branding.accentForeground ?? null);

		return () => {
			root.style.removeProperty("--primary");
			root.style.removeProperty("--primary-foreground");
			root.style.removeProperty("--accent");
			root.style.removeProperty("--accent-foreground");
			root.style.removeProperty("--sidebar-primary");
			root.style.removeProperty("--sidebar-primary-foreground");
		};
	}, [
		branding.primary,
		branding.primaryForeground,
		branding.accent,
		branding.accentForeground,
	]);
}
