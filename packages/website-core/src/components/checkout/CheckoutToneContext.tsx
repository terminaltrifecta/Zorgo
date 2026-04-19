"use client";

import React, { createContext, useContext, useMemo } from "react";
import {
	mergeCheckoutToneStyles,
	type CheckoutToneStyles,
} from "./checkoutToneStyles";

const CheckoutToneContext = createContext<CheckoutToneStyles | null>(null);

const CheckoutIsDarkContext = createContext(false);

export function CheckoutToneProvider({
	children,
	isDark,
	styleOverrides,
}: {
	children: React.ReactNode;
	isDark: boolean;
	/** Optional: replace individual class tokens; merged over defaults from `mergeCheckoutToneStyles`. */
	styleOverrides?: Partial<CheckoutToneStyles>;
}) {
	const value = useMemo(
		() => mergeCheckoutToneStyles(isDark, styleOverrides),
		[isDark, styleOverrides],
	);
	return (
		<CheckoutToneContext.Provider value={value}>
			<CheckoutIsDarkContext.Provider value={isDark}>
				{children}
			</CheckoutIsDarkContext.Provider>
		</CheckoutToneContext.Provider>
	);
}

export function useCheckoutToneStyles(): CheckoutToneStyles {
	const ctx = useContext(CheckoutToneContext);
	if (!ctx) {
		return mergeCheckoutToneStyles(false);
	}
	return ctx;
}

/** True when `CartPage` / `PaymentPage` use `tone="dark"` (full-bleed shell relies on this). */
export function useCheckoutToneIsDark(): boolean {
	return useContext(CheckoutIsDarkContext);
}
