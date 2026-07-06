// pinned versions that the package is built with

export const PINNED_VERSIONS = {
	next: "^16",
	react: "19.1.0",
	"react-dom": "19.1.0",
	node: ">=20",
	wrangler: "^4.34.0",
	"@opennextjs/cloudflare": "^1.19.0",
} as const;

export type PinnedPackage = keyof typeof PINNED_VERSIONS;
