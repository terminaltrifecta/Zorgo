// pinned versions that the package is built with

import { version as zorgoNextVersion } from "../../package.json";

export const PINNED_VERSIONS = {
	// tracks this package's own version so scaffolded sites can't drift onto an
	// unpublished pin
	"@zorgo/next": zorgoNextVersion,
	"@cloudflare/kv-asset-handler": "0.4.0",
	"@opennextjs/cloudflare": "1.19.11",
	"@stripe/react-stripe-js": "6.7.0",
	"@stripe/stripe-js": "9.9.0",
	"@supabase/ssr": "0.5.2",
	"@supabase/supabase-js": "2.47.5",
	"class-variance-authority": "0.7.1",
	"clsx": "2.1.1",
	"date-fns": "4.1.0",
	"date-fns-tz": "3.2.0",
	"geojson-vt": "4.0.2",
	"gsap": "3.12.7",
	"iconoir-react": "7.8.0",
	"libphonenumber-js": "1.13.8",
	"lucide-react": "1.23.0",
	"promise-timeout": "1.3.0",
	"sharp": "0.34.5",
	"stripe": "17.4.0",
	"tailwind-merge": "3.0.1",
	"tailwindcss-animate": "1.0.7",
	"zod": "4.3.6",

	"next": "16.2.10",
	"react": "19.2.4",
	"react-dom": "19.2.4"

};

export const DEV_DEPENDENCIES = {
	"wrangler": "4.86.0",
	"@tailwindcss/postcss": "4.3.2",
	"@types/node": "20.19.43",
	"@types/react": "19.2.17",
	"@types/react-dom": "19.2.3",
	"babel-plugin-react-compiler": "1.0.0",
	"eslint": "9.39.4",
	"eslint-config-next": "16.2.10",
	"tailwindcss": "4.3.2",
	"typescript": "5.9.3",
	"tsx": "4.23.0",
	"@next/env": "16.2.10"
}

export type PinnedPackage = keyof typeof PINNED_VERSIONS;
