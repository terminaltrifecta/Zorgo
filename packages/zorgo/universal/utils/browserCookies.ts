const globalDocument = globalThis as {
	document?: {
		cookie: string;
	};
};

export function getCookie(name: string): string | null {
	if (!globalDocument.document) return null;

	// Escape regex metacharacters so cookie names are matched literally.
	const cookieName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const match = globalDocument.document.cookie.match(
		new RegExp(`(?:^|; )${cookieName}=([^;]*)`),
	);

	return match ? decodeURIComponent(match[1]!) : null;
}

export function setCookie(name: string, value: string, maxAgeDays = 365) {
	if (!globalDocument.document) return;

	globalDocument.document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeDays * 86400}; SameSite=Lax`;
}
