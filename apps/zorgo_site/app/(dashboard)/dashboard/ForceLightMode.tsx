"use client";

import { useEffect } from "react";

/**
 * Ensures the dashboard is always shown in light mode by removing the "dark" class
 * from the document. Use only inside dashboard routes.
 */
export function ForceLightMode() {
	useEffect(() => {
		const root = document.documentElement;
		root.classList.remove("dark");
		return () => {};
	}, []);
	return null;
}
