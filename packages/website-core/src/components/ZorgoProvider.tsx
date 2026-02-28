"use client";

import React, {
	createContext,
	useContext,
	useEffect,
	useState,
	type ReactNode,
} from "react";
import { MenuStore, LocationStore } from "@zorgo/universal";
import { supabase } from "@zorgo/universal/utils/supabase";

export interface ZorgoConfig {
	shortUrlPath?: string;
}

const defaultConfig: Required<ZorgoConfig> = {
	shortUrlPath: "/s",
};

export interface ZorgoContextValue {
	apiKey: string;
	config: Required<ZorgoConfig>;
}

const ZorgoContext = createContext<ZorgoContextValue | null>(null);

export function useZorgoContext(): ZorgoContextValue {
	const ctx = useContext(ZorgoContext);
	if (!ctx) {
		throw new Error("useZorgoContext must be used within a Zorgo Provider");
	}
	return ctx;
}

export const useZorgo = useZorgoContext;

async function validateApiKeyAndGetFranchiseId(
	apiKey: string,
): Promise<number> {
	if (!apiKey) throw new Error("API key is required");

	const { data, error } = await supabase
		.from("api_keys")
		.select("franchise_id, allowed_domains, is_active")
		.eq("key_value", apiKey)
		.eq("is_active", true)
		.single();

	if (error || !data) {
		throw new Error("Invalid API key");
	}

	const franchiseId = data.franchise_id as number;

	if (
		data.allowed_domains &&
		data.allowed_domains.length > 0 &&
		typeof window !== "undefined"
	) {
		const origin = window.location.hostname;
		const isAllowed = (data.allowed_domains as string[]).some(
			(domain: string) => {
				if (domain.startsWith("*.")) {
					const baseDomain = domain.slice(2);
					return origin === baseDomain || origin.endsWith("." + baseDomain);
				}
				return origin === domain;
			},
		);
		if (!isAllowed) {
			throw new Error("API key not allowed for this domain");
		}
	}

	return franchiseId;
}

/** Top-level init: validate API key, set franchise on stores, load menu and locations. */
async function mountWithApiKey(apiKey: string): Promise<void> {
	const franchiseId = await validateApiKeyAndGetFranchiseId(apiKey);
	LocationStore.getState().setFranchiseId(franchiseId);
	MenuStore.setState({ franchiseId });

	await Promise.all([
		MenuStore.getState().start(),
		LocationStore.getState().fetchLocations(),
	]);
}

export function ZorgoProvider({
	children,
	apiKey,
	config: configProp,
}: {
	children: ReactNode;
	apiKey: string;
	config?: ZorgoConfig;
}) {
	const [ready, setReady] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const config: Required<ZorgoConfig> = {
		...defaultConfig,
		...configProp,
	};

	// keeps important stores rendered
	useEffect(() => {
		let cancelled = false;
		mountWithApiKey(apiKey)
			.then(() => {
				if (!cancelled) setReady(true);
			})
			.catch((err) => {
				if (!cancelled) {
					setError(
						err instanceof Error ? err.message : "Failed to initialize",
					);
					setReady(true);
				}
			});
		return () => {
			cancelled = true;
		};
	}, [apiKey]);

	if (error) {
		return (
			<div className="flex min-h-[200px] items-center justify-center p-4 text-red-600">
				{error}
			</div>
		);
	}

	if (!ready) {
		return (
			<div className="flex min-h-[200px] items-center justify-center p-4">
				<div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600" />
			</div>
		);
	}

	return (
		<ZorgoContext.Provider value={{ apiKey, config }}>
			{children}
		</ZorgoContext.Provider>
	);
}
