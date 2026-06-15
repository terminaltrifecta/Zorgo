// app/cart/page.tsx

"use client";

import { CartPage } from "@zorgo-website-core";
import { DynamicFormShell } from "@zorgo-website-core/src/components/Form";

export default function Cart() {

	function onSubmit() {
		console.log("onSubmit");
	}

	return (
		<DynamicFormShell onSubmit={onSubmit}>
			<CartPage />
		</DynamicFormShell>
	);
}
