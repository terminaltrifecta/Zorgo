// Server-only entry (@zorgo/next/server). Node/Server-Component safe: no React,
// no "use client", no client hooks — so scripts/prebuild.ts and the
// app/api/zorgo-token route can import the token-exchange and build pipeline
// from the package instead of scaffolding their own copies. Shipping these here
// means a package update fixes every site, rather than each site freezing a
// forked copy at scaffold time.
import { writeFileSync, mkdirSync, existsSync, readdirSync } from "fs";
import path from "path";
import { loadEnvConfig } from "@next/env";
import { z } from "zod";
import type { Menu } from "@zorgo/universal/utils/menuUtils";
import type { Location } from "@zorgo/universal/interfaces";
import { buildRestaurantJsonLd } from "./seo";
import { optimizeSiteImages, stampItemImages } from "./internal/images";

// localhost fallback keeps a stray dev run from silently hitting production.
// Read at call time, never at module load: prebuild imports this file before it
// calls loadEnvConfig(), and ES imports are evaluated first — a module-level
// read would freeze to the fallback before .env is loaded.
function apiBaseUrl(): string {
	return process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000";
}

/** Why a site token could not be obtained — lets callers report precisely. */
export type SiteTokenFailure = "missing-secret" | "rejected" | "unreachable";

export class SiteTokenError extends Error {
	readonly reason: SiteTokenFailure;
	constructor(reason: SiteTokenFailure, message: string, options?: { cause?: unknown }) {
		super(message, options);
		this.name = "SiteTokenError";
		this.reason = reason;
	}
}

/**
 * Exchange ZORGO_SITE_SECRET for a short-lived site token.
 *
 * Throws a {@link SiteTokenError} that distinguishes the three failure modes
 * (secret not set / endpoint rejected the secret / endpoint unreachable) rather
 * than collapsing them into one misleading "missing secret" message.
 */
export async function fetchSiteToken(): Promise<string> {
	const secret = process.env.ZORGO_SITE_SECRET;
	if (!secret) {
		throw new SiteTokenError(
			"missing-secret",
			"ZORGO_SITE_SECRET is not set. Add it to this site's .env.",
		);
	}

	const url = `${apiBaseUrl()}/auth/site-token`;
	let res: Response;
	try {
		res = await fetch(url, {
			method: "POST",
			headers: { "x-zorgo-site-secret": secret },
		});
	} catch (cause) {
		throw new SiteTokenError(
			"unreachable",
			`Could not reach the site-token endpoint at ${url}. Check NEXT_PUBLIC_API_BASE_URL and that the API is running.`,
			{ cause },
		);
	}

	if (!res.ok) {
		const body = (await res.text().catch(() => "")).slice(0, 200);
		throw new SiteTokenError(
			"rejected",
			`The site-token endpoint rejected the request (${res.status} ${res.statusText}) at ${url}. ` +
				`This usually means ZORGO_SITE_SECRET is wrong for this environment.${body ? ` Response: ${body}` : ""}`,
		);
	}

	const { token } = (await res.json()) as { token?: string };
	if (!token) {
		throw new SiteTokenError(
			"rejected",
			`The site-token endpoint returned 200 but no token at ${url}.`,
		);
	}
	return token;
}

// ---------------------------------------------------------------------------
// Prebuild pipeline
// ---------------------------------------------------------------------------
// Everything below runs at build time in a scaffolded site's cwd, fetching
// franchise data and writing the generated modules/assets the site imports.

interface FetchArgs {
	franchiseId: number;
	token: string;
}

const BrandingSchema = z
	.object({
		backgroundBase: z.string().default("#F5F5F5"),
		primary: z.string().default("#3264FF"),
		accent: z.string().default("#9696FF"),
		fontFamily: z.string().default("Inter"), // Google Font family name
	})
	.prefault({});
type Branding = z.infer<typeof BrandingSchema>;

// A freshly-created franchise commonly has null columns (no site_url set yet,
// name not filled in). Coerce null|undefined to sensible values instead of
// letting z.string() throw on null and blow up JSON-LD generation.
const FranchiseSchema = z
	.object({
		name: z
			.string()
			.nullish()
			.transform((v) => v ?? process.env.ZORGO_PROJECT_NAME ?? "Restaurant"),
		site_url: z
			.string()
			.nullish()
			.transform((v) => v ?? undefined),
	})
	.prefault({});

const LocationsSchema = z.array(z.unknown()).prefault([]);

// Mirrors PublicFeatureConfig on main_service. Every branch is nullable and the
// whole thing prefaults, so a franchise with no config rows — or an API that
// 404s because it hasn't been deployed yet — writes a file of nulls instead of
// breaking the build.
const FeatureConfigSchema = z
	.object({
		catering: z
			.object({
				does_cater: z.boolean().nullish(),
				minimum_notice_hours: z.number().nullish(),
				minimum_people_required: z.number().nullish(),
				minimum_price: z.number().nullish(),
				preferred_time: z.string().nullish(),
				// Passed through unvalidated, same reasoning as food_truck below: the
				// server parsed it against CateringSection, and the generated file is
				// typed CateringSiteConfig, so tsc checks the shape at the site.
				sections: z.array(z.unknown()).nullish(),
			})
			.nullish()
			.transform((v) => v ?? null),
		catering_bulk_discount: z
			.object({
				is_active: z.boolean().nullish(),
				full_discount_at: z.number().nullish(),
				maximum_percent_off: z.number().nullish(),
			})
			.nullish()
			.transform((v) => v ?? null),
		// Passed through unvalidated: the server already parsed it against
		// FoodTruckConfig, and re-declaring eight money fields here just creates a
		// second place to forget one. The site imports it as FoodTruckConfigValue.
		food_truck: z.unknown().transform((v) => v ?? null),
		ordering: z
			.object({
				minimum_notice_minutes: z.number().nullish(),
			})
			.nullish()
			.transform((v) => v ?? null),
	})
	.prefault({ food_truck: null, ordering: null });

const MenuSchema = z.object({
	items: z.array(z.unknown()).default([]),
	categories: z.array(z.unknown()).default([]),
	components: z.array(z.unknown()).default([]),
	rules: z.array(z.unknown()).default([]),
});

async function fetchData<T>(
	endpoint: string,
	token: string,
	schema: z.ZodType<T>,
): Promise<T> {
	try {
		const res = await fetch(`${apiBaseUrl()}${endpoint}`, {
			headers: { Authorization: `Bearer ${token}` },
		});
		if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
		const body = await res.json();
		return schema.parse(body?.data ?? body);
	} catch (err) {
		console.error(`prebuild: ${endpoint} failed, using defaults:`, err);
		return schema.parse(undefined);
	}
}

// style stuff
const FONT_ON_LIGHT = "#0a0a0a";
const FONT_ON_DARK = "#f5f5f5";
const NEUTRAL_GRAY = { r: 128, g: 128, b: 128 };
/** How far a surface shifts toward neutral gray. Larger reads as more separated from the base. */
const SURFACE_SHIFT_SUBTLE = 0.1;
const SURFACE_SHIFT_STRONG = 0.18;

function parseHexRgb(background: string): { r: number; g: number; b: number } | null {
	const hex = background.trim().replace(/^#/, "");
	const full =
		hex.length === 3
			? hex
					.split("")
					.map((c) => c + c)
					.join("")
			: hex;
	if (full.length !== 6 || Number.isNaN(Number.parseInt(full, 16))) {
		return null;
	}
	return {
		r: Number.parseInt(full.slice(0, 2), 16),
		g: Number.parseInt(full.slice(2, 4), 16),
		b: Number.parseInt(full.slice(4, 6), 16),
	};
}

function toHex({ r, g, b }: { r: number; g: number; b: number }): string {
	return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

function relativeLuminance({ r, g, b }: { r: number; g: number; b: number }): number {
	return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Off-black on light backgrounds, off-white on dark. */
function deriveFontColor(background: string): string {
	const rgb = parseHexRgb(background);
	if (!rgb) return FONT_ON_LIGHT;
	return relativeLuminance(rgb) > 0.5 ? FONT_ON_LIGHT : FONT_ON_DARK;
}

function lerpToward(
	rgb: { r: number; g: number; b: number },
	target: { r: number; g: number; b: number },
	t: number,
): string {
	return toHex({
		r: Math.round(rgb.r + (target.r - rgb.r) * t),
		g: Math.round(rgb.g + (target.g - rgb.g) * t),
		b: Math.round(rgb.b + (target.b - rgb.b) * t),
	});
}

/**
 * A raised surface (cards, panels) reads as lighter on a dark base and grayer
 * on a light base — nudging toward neutral gray gets both for free. Unlike the
 * old flat +delta-per-channel formula, a lerp can never clip: a white base
 * can't get any lighter, so `min(255, 255 + delta)` produced an invisible card
 * on a white background (e.g. Zestia's #FFFFFF, whose Modish spec wants a
 * visibly grayer #F1F1F2 card).
 */
function deriveElevatedBackground(background: string): string {
	const rgb = parseHexRgb(background);
	if (!rgb) return background;
	const t = relativeLuminance(rgb) > 0.5 ? SURFACE_SHIFT_SUBTLE : SURFACE_SHIFT_STRONG;
	return lerpToward(rgb, NEUTRAL_GRAY, t);
}

/** Inset surface (wells, sunken fields) — shifts toward gray less than elevated on a dark base, more on a light one, so it always reads as the deeper of the two. */
function deriveRecessedBackground(background: string): string {
	const rgb = parseHexRgb(background);
	if (!rgb) return background;
	const t = relativeLuminance(rgb) > 0.5 ? SURFACE_SHIFT_STRONG : SURFACE_SHIFT_SUBTLE;
	return lerpToward(rgb, NEUTRAL_GRAY, t);
}

// Omit empty values: opennextjs-cloudflare injects [vars] into the build env, so
// an empty NEXT_PUBLIC_SITE_URL (a site piloted before its URL is set) would land
// as "" — a defined-but-empty value that slips past the `?? localhost` fallbacks in
// layout/robots/sitemap and makes new URL("") throw, failing the build/deploy.
// Leaving the var out keeps it `undefined` so those fallbacks fire.
function varsBlock(vars: Record<string, string>): string {
	return Object.entries(vars)
		.filter(([, value]) => value !== "")
		.map(([key, value]) => `${key} = "${value}"`)
		.join("\n");
}

/**
 * Pure builder, kept separate from the file write so it's testable without
 * touching the filesystem or real process.env. `env` is the site's .env — the
 * single source of truth wrangler.toml is regenerated from on every prebuild.
 */
export function buildWranglerToml(env: NodeJS.ProcessEnv): string {
	const name = env.ZORGO_PROJECT_NAME ?? "zorgo-site";
	const siteUrl = env.NEXT_PUBLIC_SITE_URL ?? "";
	const apiUrl = env.NEXT_PUBLIC_API_BASE_URL ?? "";
	const baseUrl = env.NEXT_PUBLIC_BASE_URL ?? siteUrl;
	const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL ?? "";

	// custom_domain routes need a bare hostname; skip them if the site URL isn't
	// a parseable absolute URL (e.g. a local/placeholder value).
	let host: string | undefined;
	try {
		host = new URL(siteUrl).hostname;
	} catch {
		host = undefined;
	}
	const routes = host
		? `
[[routes]]
pattern = "${host}"
custom_domain = true

[[routes]]
pattern = "www.${host}"
custom_domain = true
`
		: "";

	// Zestia's hand-written toml (the target shape for the port) runs
	// nodejs_compat_v2, not the nodejs_compat this used to emit unconditionally.
	const toml = `# AUTO-GENERATED by scripts/prebuild.ts from .env — do not edit.
name = "${name}"
main = ".open-next/worker.js"
compatibility_date = "2024-09-23"
compatibility_flags = ["nodejs_compat_v2"]

# No [build] hook: \`opennextjs-cloudflare deploy\` populates the prerender cache
# into .open-next/assets and THEN runs \`wrangler deploy\`, so a build hook here
# would wipe .open-next after the cache was copied and every SSG page would 404.
# The npm scripts / Workers Builds "Build command" run the build explicitly.

[assets]
directory = ".open-next/assets"
binding = "ASSETS"

[vars]
${varsBlock({
	NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
	NEXT_PUBLIC_API_BASE_URL: apiUrl,
	NEXT_PUBLIC_SITE_URL: siteUrl,
	NEXT_PUBLIC_BASE_URL: baseUrl,
})}

[observability]
enabled = true

[observability.logs]
enabled = true
invocation_logs = true
${routes}${buildStagingBlock(env, name, supabaseUrl, apiUrl)}`;

	return toml;
}

/**
 * A staging worker is what lets a ported site ship gradually without touching
 * the production custom domain — so `routes = []` here is load-bearing, not
 * optional. Driven by one env var (NEXT_PUBLIC_STAGING_BASE_URL) rather than a
 * general multi-env list: today's ports only ever need the one staging env.
 */
function buildStagingBlock(
	env: NodeJS.ProcessEnv,
	name: string,
	supabaseUrl: string,
	apiUrl: string,
): string {
	const stagingUrl = env.NEXT_PUBLIC_STAGING_BASE_URL ?? "";
	return `
[env.staging]
name = "${name}-staging"
routes = []

[env.staging.vars]
${varsBlock({
	NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
	NEXT_PUBLIC_API_BASE_URL: apiUrl,
	NEXT_PUBLIC_SITE_URL: stagingUrl,
	NEXT_PUBLIC_BASE_URL: stagingUrl,
})}
`;
}

function writeWranglerToml() {
	writeFileSync(path.join(process.cwd(), "wrangler.toml"), buildWranglerToml(process.env));
}

async function logo({ franchiseId, token }: FetchArgs) {
	const logoResponse = await fetch(
		`${apiBaseUrl()}/franchise-info/logo/${franchiseId}`,
		{ headers: { Authorization: `Bearer ${token}` } },
	);

	// 404 (no logo) returns a JSON body — don't persist it as logo.png, or the
	// icon/OG image would render an error blob instead of falling back.
	if (!logoResponse.ok) return;

	const arrayBuffer = await logoResponse.arrayBuffer();
	const buffer = Buffer.from(arrayBuffer);

	const outDir = path.join(process.cwd(), `public/images/`);
	mkdirSync(outDir, { recursive: true });
	// One file regardless of the source extension: fetchLogo (main_service) probes
	// storage for logo.png then logo.jpg and returns whichever exists, so by here
	// there is exactly one blob to persist.
	writeFileSync(path.join(outDir, "logo.png"), buffer);
}

// Embedding vectors are per-item and huge; they'd ship in the client bundle for
// nothing. ponytail: name-based drop, revisit if the API starts returning the
// menu trimmed already.
const dropHeavyColumns = (key: string, value: unknown) =>
	key.endsWith("_vector") || key.endsWith("_embedding") ? undefined : value;

function writeMenuModule(menu: Menu) {
	const outDir = path.join(process.cwd(), `lib/generated/`);
	mkdirSync(outDir, { recursive: true });
	// typed module so consumers get Menu-checked imports instead of an
	// untyped runtime fetch of menu.json.
	//
	// The API returns whole DB rows, which carry columns the interfaces don't
	// declare (created_at, status_id, embeddings...). Annotating the literal
	// directly triggers TS excess-property checking and fails the site build
	// every time a column is added, so assert instead — the shape is validated
	// server-side, and consumers still import a typed `Menu`.
	writeFileSync(
		path.join(outDir, "menu.ts"),
		`// AUTO-GENERATED by scripts/prebuild.ts — do not edit.\n` +
			`import type { Menu } from "@zorgo/next";\n\n` +
			`export const menu = ${JSON.stringify(menu, dropHeavyColumns, 2)} as unknown as Menu;\n`,
	);
}

async function menu({ franchiseId, token }: FetchArgs): Promise<Menu> {
	const menuResponse = await fetch(
		`${apiBaseUrl()}/franchise-info/menu/${franchiseId}`,
		{ headers: { Authorization: `Bearer ${token}` } },
	);

	// A non-ok response is a real failure (auth, server error) — fail loudly.
	if (!menuResponse.ok) {
		throw new Error(
			`menu fetch failed ${menuResponse.status}: ${await menuResponse.text()}`,
		);
	}

	const body = await menuResponse.json();
	const parsed = MenuSchema.parse(body?.data ?? {}) as Menu;

	// An empty menu is expected for a freshly-initialized franchise that hasn't
	// added items yet. Ship a valid empty menu.ts and keep building — the
	// storefront renders its empty state instead of failing the whole build.
	if (parsed.items.length === 0) {
		console.warn(
			"prebuild: franchise has no menu items yet — generating an empty menu. " +
				"Add items in the dashboard and rebuild to populate the storefront.",
		);
	}

	// Must precede writeMenuModule: it stamps local_key onto the image records
	// that get serialized into menu.ts.
	await stampItemImages(parsed, process.cwd());

	writeMenuModule(parsed);
	return parsed;
}

// franchise row (name, site_url) -> Restaurant JSON-LD, written as a typed
// module the layout imports and drops into <head>.
async function jsonLd(
	{ franchiseId, token }: FetchArgs,
	menuData: Menu,
	locationRows: Location[],
) {
	const franchise = await fetchData(
		`/franchise-info/franchise/${franchiseId}`,
		token,
		FranchiseSchema,
	);
	const url = franchise.site_url;

	const data = buildRestaurantJsonLd(menuData, {
		name: franchise.name,
		url,
		image: url ? `${url}/images/logo.png` : undefined,
		locations: locationRows,
	});

	const outDir = path.join(process.cwd(), `lib/generated/`);
	mkdirSync(outDir, { recursive: true });
	writeFileSync(
		path.join(outDir, "jsonld.ts"),
		`// AUTO-GENERATED by scripts/prebuild.ts — do not edit.\n` +
			`export const restaurantJsonLd = ${JSON.stringify(data, null, 2)};\n`,
	);
}

// public locations (address, coordinates, weekly hours) -> a typed module the
// site imports, so hours render into the static HTML instead of arriving after
// the client store hydrates.
async function locations({ franchiseId, token }: FetchArgs): Promise<Location[]> {
	const rows = await fetchData(
		`/franchise-info/locations/${franchiseId}`,
		token,
		LocationsSchema,
	);

	const outDir = path.join(process.cwd(), `lib/generated/`);
	mkdirSync(outDir, { recursive: true });
	// Asserted rather than annotated for the same reason menu.ts is: the API
	// returns whole DB rows, and excess-property checking would fail the site
	// build every time a column is added.
	writeFileSync(
		path.join(outDir, "locations.ts"),
		`// AUTO-GENERATED by scripts/prebuild.ts — do not edit.\n` +
			`import type { Location } from "@zorgo/next";\n\n` +
			`export const locations = ${JSON.stringify(rows, null, 2)} as unknown as Location[];\n`,
	);
	return rows as Location[];
}

// Franchise settings a page reads but never mutates (catering minimums, the bulk
// discount, food-truck pricing). Prebuilt rather than fetched at runtime: it's
// build-time-constant per deploy, so a store or a hook for it would be three
// moving parts to deliver a constant — and the client no longer needs an anon
// Supabase read against franchise_feature_config to get it.
async function featureConfig({ franchiseId, token }: FetchArgs) {
	const config = await fetchData(
		`/franchise-info/feature-config/${franchiseId}`,
		token,
		FeatureConfigSchema,
	);

	const outDir = path.join(process.cwd(), `lib/generated/`);
	const outFile = path.join(outDir, "featureConfig.ts");

	// An all-null result means either "this franchise configures none of these"
	// or "the endpoint 404'd and fetchData fell back to defaults" — and the two
	// are indistinguishable from here. Overwriting a good file with nulls in the
	// second case silently turns off catering minimums and food-truck pricing on
	// the next deploy, so keep what is on disk and say so. A fresh clone has no
	// file yet and still gets one, so the build compiles either way.
	const empty =
		!config.catering &&
		!config.catering_bulk_discount &&
		!config.food_truck &&
		!config.ordering;
	if (empty && existsSync(outFile)) {
		console.warn(
			"prebuild: feature-config came back empty — keeping the existing lib/generated/featureConfig.ts.",
		);
		return;
	}

	mkdirSync(outDir, { recursive: true });
	writeFileSync(
		outFile,
		`// AUTO-GENERATED by scripts/prebuild.ts — do not edit.\n` +
			`import type {\n\tCateringSiteConfig,\n\tCateringBulkDiscount,\n\tFoodTruckConfigValue,\n\tOrderingSiteConfig,\n} from "@zorgo/next";\n\n` +
			`export const cateringConfig: CateringSiteConfig | null = ${JSON.stringify(config.catering, null, 2)};\n\n` +
			`export const cateringBulkDiscount: CateringBulkDiscount | null = ${JSON.stringify(config.catering_bulk_discount, null, 2)};\n\n` +
			`export const foodTruck = ${JSON.stringify(config.food_truck ?? null, null, 2)} as FoodTruckConfigValue | null;\n\n` +
			`export const orderingConfig: OrderingSiteConfig | null = ${JSON.stringify(config.ordering, null, 2)};\n`,
	);
}

const FONT_FILE_RE = /\.(woff2?|ttf|otf)$/i;

/**
 * A site that ships its own licensed font files in public/fonts/ (e.g.
 * Zestia's Gotham SSm .woff set) supplies its own @font-face rules in its
 * hand-owned globals.css — the generated branding.css must not also try to
 * @import the family from Google Fonts, or it silently replaces the site's
 * entire type system on the next prebuild.
 */
function hasSelfHostedFonts(cwd: string): boolean {
	const fontsDir = path.join(cwd, "public/fonts");
	return existsSync(fontsDir) && readdirSync(fontsDir).some((f) => FONT_FILE_RE.test(f));
}

async function styles({ franchiseId, token }: FetchArgs) {
	const brand = await fetchData(
		`/franchise-info/styles/${franchiseId}`,
		token,
		BrandingSchema,
	);

	// Same derived palette branding.css uses, persisted as JSON so the build-time
	// icon/OG/manifest routes stay on brand (they readFileSync this).
	const branding = {
		...brand,
		backgroundElevated: deriveElevatedBackground(brand.backgroundBase),
		backgroundRecessed: deriveRecessedBackground(brand.backgroundBase),
		foreground: deriveFontColor(brand.backgroundBase),
		primaryForeground: deriveFontColor(brand.primary),
		accentForeground: deriveFontColor(brand.accent),
	};

	const stylesDir = path.join(process.cwd(), `public/styles/`);
	mkdirSync(stylesDir, { recursive: true });
	writeFileSync(
		path.join(stylesDir, "styles.json"),
		JSON.stringify(branding, null, 2),
	);

	// app/globals.css is hand-owned (see ZOR-391) and imports this file — never
	// write globals.css itself here, or a site loses any custom vars/@font-face
	// it added on the next `pnpm dev`.
	const generatedDir = path.join(process.cwd(), "app", "generated");
	mkdirSync(generatedDir, { recursive: true });
	writeFileSync(
		path.join(generatedDir, "branding.css"),
		buildBrandingCss(brand, { selfHostedFont: hasSelfHostedFonts(process.cwd()) }),
	);
}

/**
 * Pure builder for the generated branding stylesheet — separated from styles()
 * so it's testable without a network fetch or filesystem. The Google Fonts
 * @import must be the first statement in this file: app/globals.css imports it
 * before `@import "tailwindcss"`, and Tailwind's own @import resolution would
 * otherwise land the font import after non-import content, which browsers
 * silently ignore.
 */
export function buildBrandingCss(
	branding: Branding,
	opts: { selfHostedFont: boolean },
): string {
	const foreground = deriveFontColor(branding.backgroundBase);
	const primaryForeground = deriveFontColor(branding.primary);
	const accentForeground = deriveFontColor(branding.accent);
	const backgroundElevated = deriveElevatedBackground(branding.backgroundBase);
	const backgroundRecessed = deriveRecessedBackground(branding.backgroundBase);
	// Escaped for the quoted --font-sans declaration below, not the Google Fonts
	// URL param (which only ever needs the space -> + substitution).
	const fontFamilyEscaped = branding.fontFamily.replace(/"/g, '\\"');

	const fontImport = opts.selfHostedFont
		? ""
		: `@import url("https://fonts.googleapis.com/css2?family=${branding.fontFamily.replace(/ /g, "+")}:wght@400;700&display=swap");\n`;

	return `${fontImport}:root {
  --background: ${branding.backgroundBase};
  --background-elevated: ${backgroundElevated};
  --background-recessed: ${backgroundRecessed};
  --foreground: ${foreground};
  --primary: ${branding.primary};
  --primary-foreground: ${primaryForeground};
  --accent: ${branding.accent};
  --accent-foreground: ${accentForeground};
  --font-sans: "${fontFamilyEscaped}", sans-serif;
}

@theme inline {
  --color-background: var(--background);
  --color-background-elevated: var(--background-elevated);
  --color-background-recessed: var(--background-recessed);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --font-sans: var(--font-sans);
}
`;
}

/**
 * Full prebuild pipeline for a scaffolded site. Loads the site's .env, exchanges
 * the site secret for a token, then fetches franchise data and writes the
 * generated modules/assets (wrangler.toml, menu.ts, jsonld.ts, styles, logo).
 * Called from the site's thin scripts/prebuild.ts wrapper.
 */
export async function runPrebuild(): Promise<void> {
	console.log("running prebuild script...");

	// Load .env here so the wrapper stays a one-liner and can't reintroduce the
	// import-order bug (env must be loaded before any env read below).
	loadEnvConfig(process.cwd());

	// regenerate deploy config from .env before any network work
	writeWranglerToml();

	const token = await fetchSiteToken();

	const encodedPayload = token.split(".")[1];
	if (!encodedPayload) {
		throw new Error("site token is not a well-formed JWT (no payload segment)");
	}
	const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString());
	const franchiseId = payload.franchise_ids[0];

	// menu + franchise feed the JSON-LD; a menu *fetch* failure breaks the build
	// loudly, but an empty menu (new franchise) is tolerated inside menu().
	const [menuData, locationRows] = await Promise.all([
		menu({ franchiseId, token }),
		locations({ franchiseId, token }).catch((err) => {
			console.error("locations failed:", err);
			return [] as Location[];
		}),
		logo({ franchiseId, token }).catch((err) => console.error("logo failed:", err)),
		styles({ franchiseId, token }).catch((err) => console.error("styles failed:", err)),
		featureConfig({ franchiseId, token }).catch((err) =>
			console.error("featureConfig failed:", err),
		),
		// Purely local (assets/images -> public/images), so it needs no token and
		// rides along with the network work instead of adding to the wall clock.
		optimizeSiteImages(process.cwd()).catch((err) =>
			console.error("site images failed:", err),
		),
	]);

	await jsonLd({ franchiseId, token }, menuData, locationRows).catch((err) =>
		console.error("jsonLd failed:", err),
	);

	console.log("prebuild script completed");
}
