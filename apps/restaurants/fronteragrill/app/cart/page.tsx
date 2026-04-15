"use client";

import {
	CartPage,
	type CheckoutToneStyles,
} from "@zorgo-website-core";

/** Per-site token overrides (merged over shared dark defaults). */
const FRONTERA_CART_TONE_OVERRIDES: Partial<CheckoutToneStyles> = {
	cartSectionTitle:
		"text-xs font-semibold uppercase tracking-[0.2em] text-fronteraRed-400 sm:text-sm",
	cartAddMoreLink:
		"mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-fronteraGreen-400 hover:text-fronteraRed-400",
};

export default function Cart() {
	return (
		<CartPage tone="dark" toneStyleOverrides={FRONTERA_CART_TONE_OVERRIDES} />
	);
}
