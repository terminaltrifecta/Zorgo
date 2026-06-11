// app/cart/page.tsx

"use client";

import { CartPage } from "@zorgo-website-core";

export default function Cart() {
	const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
	return <CartPage googleMapsApiKey={googleMapsApiKey} />;
}
