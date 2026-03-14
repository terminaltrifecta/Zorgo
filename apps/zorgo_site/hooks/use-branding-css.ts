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

		root.style.setProperty("--primary", branding.primary_color);
		root.style.setProperty("--primary-foreground", branding.primary_text);
		root.style.setProperty("--accent", branding.accent_color);
		root.style.setProperty("--accent-foreground", branding.accent_text);
		root.style.setProperty("--sidebar-primary", branding.accent_color);
		root.style.setProperty("--sidebar-primary-foreground", branding.accent_text);

		return () => {
			root.style.removeProperty("--primary");
			root.style.removeProperty("--primary-foreground");
			root.style.removeProperty("--accent");
			root.style.removeProperty("--accent-foreground");
			root.style.removeProperty("--sidebar-primary");
			root.style.removeProperty("--sidebar-primary-foreground");
		};
	}, [
		branding.primary_color,
		branding.primary_text,
		branding.accent_color,
		branding.accent_text,
	]);
}
