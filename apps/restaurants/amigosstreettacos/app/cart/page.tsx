"use client";

import { CartPage } from "@zorgo-website-core";
import { menuItemNameToSlug } from "@zorgo";

export default function Cart() {
	return (
		<CartPage
			urlResolver={(menuItem) => `/menu/${menuItemNameToSlug(menuItem.name)}`}
		/>
	);
}
