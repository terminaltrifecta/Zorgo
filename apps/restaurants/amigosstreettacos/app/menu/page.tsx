"use client";

import { useEffect, useState } from "react";
import ImageOverlay from "../components/ImageOverlay/ImageOverlay";
import LocationPopup from "../components/LocationPopup/LocationPopup";
import {
	Menu,
	type MenuAccordionItemClasses,
	useCart,
	useLocation,
} from "@zorgo-website-core";

export default function MenuPage() {
	const { addItem } = useCart();
	const locationSelection = useLocation(true);
	const [showLocationPopup, setShowLocationPopup] = useState(false);

	useEffect(() => {
		if (locationSelection.shouldShowLocationModal) {
			setShowLocationPopup(true);
		}
	}, [locationSelection.shouldShowLocationModal]);

	const accordionItemClasses: MenuAccordionItemClasses = {
		base: "mb-1 overflow-hidden rounded-3xl border border-[#e2e8f0] bg-white",
		trigger:
			"text-[#0f172a] transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
		title: "text-base font-semibold tracking-tight text-[#0f172a]",
		indicator: "text-[#0f172a]",
		content: "space-y-2 px-4 pb-4",
		itemRow:
			"flex items-center gap-4 rounded-2xl border border-[#e2e8f0] px-2",
		itemLink:
			"flex-1 rounded-xl p-3 text-left text-[#0f172a] no-underline transition-opacity hover:opacity-90",
		itemTitle: "text-sm font-semibold leading-tight text-[#0f172a]",
		itemDescription: "mt-1.5 text-sm leading-snug text-[#64748b]",
		itemPrice:
			"shrink-0 text-sm font-semibold tabular-nums text-[#0f172a]",
		customizeLink:
			"inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#e2e8f0] text-[#0f172a] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
	};

	return (
		<div className="d-grid">
			<ImageOverlay text="Our Menu" img="/static/assets/about/amigosgrub.jpg" />
			<div className="grid gap-y-4 p-4">
				<LocationPopup
					show={showLocationPopup}
					onClose={() => setShowLocationPopup(false)}
				/>

				<Menu
					displayType="accordion"
					onAddToCart={addItem}
					onLocationSelect={() => setShowLocationPopup(true)}
					showPrices={true}
					showDescription={true}
					requireLocation={true}
					itemLinkPrefix="/menu"
					accordionItemClasses={accordionItemClasses}
					loadingClassNames={{
						root: "border-[#e2e8f0] bg-white text-inherit",
						text: "text-[#64748b]",
					}}
				/>
			</div>
		</div>
	);
}
