"use client";

import React, { useEffect, createContext, useContext, useState, ReactNode } from "react";
import { initializeZorgo, Zorgo } from "../init";

const ZorgoContext = createContext<Zorgo | null>(null);

export const useZorgo = () => {
	const context = useContext(ZorgoContext);
	if (!context) {
		throw new Error("useZorgo must be used within a ZorgoProvider");
	}
	return context;
};

export interface ZorgoProviderProps {
	children: ReactNode;
	franchiseId: number;
	apiKey: string;
	loadingComponent?: ReactNode;
	errorComponent?: (error: string) => ReactNode;
}

export function ZorgoProvider({
	children,
	franchiseId,
	apiKey,
	loadingComponent,
	errorComponent,
}: ZorgoProviderProps) {
	const [zorgoInstance, setZorgoInstance] = useState<Zorgo | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		const init = async () => {
			try {
				if (!apiKey) {
					throw new Error("API key is required");
				}

				// Initialize Zorgo - this will validate API key and throw if invalid
				const instance = await initializeZorgo(franchiseId, apiKey);

				// Initialize menu and locations in parallel
				await Promise.all([
					instance.initMenu(),
					instance.initLocations(),
				]);

				setZorgoInstance(instance);
			} catch (err: any) {
				console.error("Failed to initialize Zorgo:", err);
				setError(err.message || "Failed to initialize Zorgo");
			} finally {
				setLoading(false);
			}
		};

		init();
	}, [franchiseId, apiKey]);

	if (loading) {
		return loadingComponent ? <>{loadingComponent}</> : <div>Loading Zorgo...</div>;
	}

	if (error) {
		return errorComponent ? <>{errorComponent(error)}</> : <div>Error: {error}</div>;
	}

	if (!zorgoInstance) {
		return null;
	}

	return (
		<ZorgoContext.Provider value={zorgoInstance}>
			{children}
		</ZorgoContext.Provider>
	);
}

