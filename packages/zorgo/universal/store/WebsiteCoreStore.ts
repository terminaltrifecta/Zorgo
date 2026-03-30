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


interface WebsiteCoreState {
	logLevel: number;

	apiKey?: string;
	config: ZorgoConfig;

	consentGiven: boolean;
	consentAnswered: boolean;
	anonymousId: string | null;

	getAuthHeaders: () => Record<string, string> | undefined;
	getSiteUrl: () => string | undefined;
	getAnonymousId: () => string | null;

	setConsent: (granted: boolean) => void;

	initialize: (params: { apiKey?: string; config?: ZorgoConfig }) => void;
}

const websiteCoreStore = create<WebsiteCoreState>()(
	devtools(
		(set, get) => ({
			logLevel: 1,
			config: ZorgoConfigSchema.parse({}),
			consentGiven: getCookie("zorgo_consent") === "1",
			consentAnswered: getCookie("zorgo_consent") !== null,
			anonymousId: getCookie("zorgo_anon_id"),

			getAuthHeaders: () => {
				if (!get().apiKey) {
					get().logLevel <= 3 &&
						console.error("Cannot get auth headers without an API key");
					return;
				}

				return {
					"Content-Type": "application/json",
					"X-Zorgo-Api-Key": get().apiKey!,
				};
			},

			getSiteUrl: () => {
				const configSiteUrl = get().config.siteUrl;
				const envSiteUrl =
					typeof process !== "undefined"
						? process.env?.NEXT_PUBLIC_SITE_URL
						: undefined;

				if (!configSiteUrl && !envSiteUrl) {
					get().logLevel <= 3 && console.error("No site url found.");
					return undefined;
				}

				return configSiteUrl || envSiteUrl;
			},

			getAnonymousId: () => get().anonymousId,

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

			initialize: ({ apiKey, config }: { apiKey?: string; config?: ZorgoConfig }) => {
				const parsedConfig = ZorgoConfigSchema.parse(config || {});

				set({
					apiKey,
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
