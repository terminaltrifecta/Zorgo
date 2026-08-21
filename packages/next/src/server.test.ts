import { describe, it, expect } from "vitest";
import { buildWranglerToml, buildBrandingCss } from "./server";

const zestiaBranding = {
	backgroundBase: "#FFFFFF",
	primary: "#D91418",
	accent: "#A30F12",
	fontFamily: "Inter",
};

const prodEnv = {
	ZORGO_PROJECT_NAME: "zestia",
	NEXT_PUBLIC_SITE_URL: "https://gozestia.com/",
	NEXT_PUBLIC_API_BASE_URL: "https://api.zorgotech.com",
	NEXT_PUBLIC_BASE_URL: "https://gozestia.com/",
	NEXT_PUBLIC_SUPABASE_URL: "https://dhnpoxorllfdobwftkyb.supabase.co",
} as NodeJS.ProcessEnv;

describe("buildWranglerToml", () => {
	it("emits the production block with custom_domain routes and the v2 compat flag", () => {
		const toml = buildWranglerToml(prodEnv);
		expect(toml).toContain('name = "zestia"');
		expect(toml).toContain('compatibility_flags = ["nodejs_compat_v2"]');
		expect(toml).toContain('pattern = "gozestia.com"');
		expect(toml).toContain('pattern = "www.gozestia.com"');
		expect(toml).toContain('NEXT_PUBLIC_BASE_URL = "https://gozestia.com/"');
	});

	it("always emits a staging env with an empty routes list, named off the project", () => {
		const toml = buildWranglerToml(prodEnv);
		expect(toml).toContain("[env.staging]");
		expect(toml).toContain('name = "zestia-staging"');
		expect(toml).toContain("routes = []");
	});

	it("never lets the staging env emit a custom_domain route", () => {
		const toml = buildWranglerToml(prodEnv);
		const stagingBlock = toml.slice(toml.indexOf("[env.staging]"));
		expect(stagingBlock).not.toContain("custom_domain");
	});

	it("points the staging vars at the staging URL when NEXT_PUBLIC_STAGING_BASE_URL is set", () => {
		const toml = buildWranglerToml({
			...prodEnv,
			NEXT_PUBLIC_STAGING_BASE_URL: "https://zestia-staging.clawsorgo.workers.dev/",
		} as NodeJS.ProcessEnv);
		const stagingBlock = toml.slice(toml.indexOf("[env.staging.vars]"));
		expect(stagingBlock).toContain(
			'NEXT_PUBLIC_BASE_URL = "https://zestia-staging.clawsorgo.workers.dev/"',
		);
		expect(stagingBlock).toContain(
			'NEXT_PUBLIC_SITE_URL = "https://zestia-staging.clawsorgo.workers.dev/"',
		);
		// unrelated vars carry over unchanged from prod
		expect(stagingBlock).toContain('NEXT_PUBLIC_SUPABASE_URL = "https://dhnpoxorllfdobwftkyb.supabase.co"');
	});

	it("omits NEXT_PUBLIC_SITE_URL/BASE_URL from staging vars when no staging URL is configured yet", () => {
		const toml = buildWranglerToml(prodEnv);
		const stagingBlock = toml.slice(
			toml.indexOf("[env.staging.vars]"),
			toml.indexOf("[env.staging.vars]") + 300,
		);
		expect(stagingBlock).not.toContain("NEXT_PUBLIC_SITE_URL");
		expect(stagingBlock).not.toContain("NEXT_PUBLIC_BASE_URL");
	});
});

describe("buildBrandingCss", () => {
	it("derives a visibly different, gray-shifted card surface from a white background", () => {
		const css = buildBrandingCss(zestiaBranding, { selfHostedFont: false });
		// on a white base, elevated must shift toward gray (the bug: the old
		// +delta-clamped-at-255 formula produced an invisible #FFFFFF card here)
		expect(css).toContain("--background-elevated: #f2f2f2;");
		// recessed goes further toward gray than elevated on a light base, so it
		// always reads as the deeper of the two surfaces
		expect(css).toContain("--background-recessed: #e8e8e8;");
	});

	it("derives a lighter raised surface than inset surface from a near-black background", () => {
		const css = buildBrandingCss(
			{ ...zestiaBranding, backgroundBase: "#0a0a0a" },
			{ selfHostedFont: false },
		);
		expect(css).toContain("--background-elevated: #1f1f1f;");
		expect(css).toContain("--background-recessed: #161616;");
	});

	it("passes an invalid backgroundBase straight through instead of throwing", () => {
		expect(() =>
			buildBrandingCss({ ...zestiaBranding, backgroundBase: "not-a-color" }, { selfHostedFont: false }),
		).not.toThrow();
		const css = buildBrandingCss(
			{ ...zestiaBranding, backgroundBase: "not-a-color" },
			{ selfHostedFont: false },
		);
		expect(css).toContain("--background: not-a-color;");
		expect(css).toContain("--background-elevated: not-a-color;");
	});

	it("URL-encodes spaces in the Google Fonts family param", () => {
		const css = buildBrandingCss(
			{ ...zestiaBranding, fontFamily: "Gotham SSm" },
			{ selfHostedFont: false },
		);
		expect(css).toContain("family=Gotham+SSm:wght@400;700");
	});

	it("escapes a quote in the font family so --font-sans stays a valid declaration", () => {
		const css = buildBrandingCss(
			{ ...zestiaBranding, fontFamily: 'Evil"Font' },
			{ selfHostedFont: false },
		);
		expect(css).toContain('--font-sans: "Evil\\"Font", sans-serif;');
	});

	it("skips the Google Fonts import for a site with self-hosted fonts", () => {
		const css = buildBrandingCss(zestiaBranding, { selfHostedFont: true });
		expect(css).not.toContain("fonts.googleapis.com");
		expect(css.startsWith(":root {")).toBe(true);
	});

	it("keeps the Google Fonts import as the first statement when it is present", () => {
		const css = buildBrandingCss(zestiaBranding, { selfHostedFont: false });
		expect(css.startsWith('@import url("https://fonts.googleapis.com')).toBe(true);
	});
});
