import z from "zod";
import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { v4 as uuidv4 } from "uuid";
import { getCookie, setCookie } from "../utils/browserCookies";

export const ZorgoConfigSchema = z.object({
	shortUrlPath: z.string().optional().default("/s"),
	siteUrl: z.url().optional(),
	franchiseId: z.union([z.string(), z.number()]).optional(),
	locationId: z.union([z.string(), z.number()]).optional(),
});

export type ZorgoConfig = z.infer<typeof ZorgoConfigSchema>;

export const SESSION_DATA_KEYS = {
	lastMenuItemId: "lastMenuItemId",
} as const;

interface WebsiteCoreState {
	logLevel: number;

	apiKey?: string;
	token?: string;
	config: ZorgoConfig;

	sessionData: Record<string, unknown>;

	consentGiven: boolean;
	consentAnswered: boolean;
	anonymousId: string | null;

	getAuthHeaders: () => Record<string, string> | undefined;
	getSiteUrl: () => string | undefined;
	getAnonymousId: () => string | null;

	setConsent: (granted: boolean) => void;

	mergeSessionData: (partial: Record<string, unknown>) => void;
	initialize: (params: { apiKey?: string; token?: string; config?: ZorgoConfig }) => void;
}

const websiteCoreStore = create<WebsiteCoreState>()(
	devtools(
		(set, get) => ({
			logLevel: 1,
			config: ZorgoConfigSchema.parse({}),
			sessionData: {},
			consentGiven: getCookie("zorgo_consent") === "1",
			consentAnswered: getCookie("zorgo_consent") !== null,
			anonymousId: getCookie("zorgo_anon_id"),

			getAuthHeaders: () => {
				const token = get().token;
				const apiKey = get().apiKey;
				if (token) {
					const h: Record<string, string> = { "Content-Type": "application/json", "Authorization": `Bearer ${token}` };
					return h;
				}
				if (apiKey) {
					const h: Record<string, string> = { "Content-Type": "application/json", "X-Zorgo-Api-Key": apiKey };
					return h;
				}
				get().logLevel <= 3 && console.error("Cannot get auth headers: no token or API key");
				return undefined;
			},

			getSiteUrl: () => {
				const configSiteUrl = get().config.siteUrl;
				const envSiteUrl =
					typeof process !== "undefined"
						? process.env.NEXT_PUBLIC_SITE_URL ||
						process.env.NEXT_PUBLIC_BASE_URL
						: undefined;
				const windowOrigin =
					typeof globalThis !== "undefined" &&
						"location" in globalThis &&
						globalThis.location?.origin
						? globalThis.location.origin
						: undefined;

				const url = configSiteUrl || envSiteUrl || windowOrigin;

				if (!url) {
					get().logLevel <= 3 && console.error("No site url found.");
					return undefined;
				}

				return url;
			},

			getAnonymousId: () => get().anonymousId,

			mergeSessionData: (partial: Record<string, unknown>) => {
				set((s) => {
					const next = { ...s.sessionData };
					for (const [k, v] of Object.entries(partial)) {
						if (v === undefined) {
							delete next[k];
						} else {
							next[k] = v;
						}
					}
					return { sessionData: next };
				});
			},

			setConsent: (granted: boolean) => {
				setCookie("zorgo_consent", granted ? "1" : "0");

				if (granted && !get().anonymousId) {
					const anonId = `anon_${uuidv4()}`;
					setCookie("zorgo_anon_id", anonId);
					set({ consentGiven: true, consentAnswered: true, anonymousId: anonId });
				} else {
					set({ consentGiven: granted, consentAnswered: true });
				}
			},

			initialize: ({ apiKey, token, config }: { apiKey?: string; token?: string; config?: ZorgoConfig }) => {
				const parsedConfig = ZorgoConfigSchema.parse(config || {});

				set({
					apiKey,
					token,
					config: parsedConfig,
					consentGiven: getCookie("zorgo_consent") === "1",
					consentAnswered: getCookie("zorgo_consent") !== null,
					anonymousId: getCookie("zorgo_anon_id"),
				});
			},
		}),
		{
			name: "websiteCoreStore",
		},
	),
);

export default websiteCoreStore;
