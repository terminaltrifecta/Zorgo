"use client";

import React, { createContext, useContext, useMemo } from "react";
import {
	getCheckoutToneStyles,
	type CheckoutToneStyles,
} from "./checkoutToneStyles";

const CheckoutToneContext = createContext<CheckoutToneStyles | null>(null);

const CheckoutIsDarkContext = createContext(false);

export function CheckoutToneProvider({
	children,
	isDark,
}: {
	children: React.ReactNode;
	isDark: boolean;
}) {
	const value = useMemo(() => getCheckoutToneStyles(isDark), [isDark]);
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
		return getCheckoutToneStyles(false);
	}
	return ctx;
}

/** True when `CartPage` / `PaymentPage` use `tone="dark"` (full-bleed shell relies on this). */
export function useCheckoutToneIsDark(): boolean {
	return useContext(CheckoutIsDarkContext);
}
