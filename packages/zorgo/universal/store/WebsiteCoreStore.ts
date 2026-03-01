import z from "zod";
import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";

export const ZorgoConfigSchema = z.object({
	shortUrlPath: z.string().optional().default("/s"),
	siteUrl: z.url().optional(),
});

export type ZorgoConfig = z.infer<typeof ZorgoConfigSchema>;

interface WebsiteCoreStore {
	logLevel: number;

	apiKey?: string;
	config: ZorgoConfig;

	getAuthHeaders: () => Record<string, string> | undefined;

    getSiteUrl: () => string | undefined;

	initialize: ({
		apiKey,
		config,
	}: {
		apiKey?: string;
		config?: ZorgoConfig;
	}) => void;
}

const websiteCoreStore = create<WebsiteCoreStore>()(
	devtools(
		(set, get) => ({
			logLevel: 1,
			config: ZorgoConfigSchema.parse({}),

			getAuthHeaders: () => {
				
                if (!get().apiKey) {
					get().logLevel <= 3 && console.error("Cannot get auth headers without an API key");
                    return
				}

				return {
					"Content-Type": "application/json",
					"X-Zorgo-Api-Key": get().apiKey!,
				};

			},

            getSiteUrl: () => {
                const configSiteUrl = get().config.siteUrl;
                const envSiteUrl = typeof process !== "undefined" ? process.env?.NEXT_PUBLIC_SITE_URL : undefined;

                if (!configSiteUrl && !envSiteUrl) {
                    get().logLevel <= 3 && console.error("No site url found.");
                    return undefined;
                }

                return configSiteUrl || envSiteUrl
            },

			initialize: ({
				apiKey,
				config,
			}: {
				apiKey?: string;
				config?: ZorgoConfig;
			}) => {
				const parsedConfig = ZorgoConfigSchema.parse(config || {});

				set({ apiKey, config: parsedConfig });
			},
		}),
		{
			name: "websiteCoreStore",
		},
	),
);

export default websiteCoreStore;
