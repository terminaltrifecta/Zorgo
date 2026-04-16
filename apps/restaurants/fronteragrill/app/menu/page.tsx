"use client";

import LocationPopup from "../components/LocationPopup/LocationPopup";
import {
	Menu,
	type MenuAccordionItemClasses,
	useCart,
	useLocation,
} from "@zorgo-website-core";

const FRONTERA_MENU_ACCORDION_ITEM_CLASSES: MenuAccordionItemClasses = {
	base: "mb-2 overflow-hidden rounded-xl border border-[#d8c2a5]/15 bg-[#262524] shadow-[0_4px_18px_rgba(0,0,0,0.28)]",
	trigger:
		"px-4 py-4 text-left text-white transition-colors hover:bg-white/[0.04] data-[open=true]:bg-white/10",
	title:
		"!font-[family-name:var(--font-body),cursive] py-1 text-left text-xl font-bold leading-snug tracking-wide !text-white",
	indicator: "!text-white/60",
	content:
		"border-t border-[#d8c2a5]/10 bg-fronteraBlack px-0 pb-2 pt-1 text-white [&_*]:text-white",
	itemRow: "border border-[rgba(216,194,165,0.18)]",
	itemLink: "text-white",
	itemTitle: "text-white",
	itemDescription: "text-white/70",
	itemPrice: "text-white",
	customizeLink:
		"border border-[rgba(216,194,165,0.18)] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
};

export default function MenuPage() {
	const { addItem } = useCart();
	const locationSelection = useLocation(true);

	return (
		<div className="min-h-screen bg-fronteraBlack">
			<div className="content-container space-y-8 py-10 text-left font-[family-name:var(--font-body),cursive] text-white">
				<LocationPopup show={locationSelection.shouldShowLocationModal} />
				<Menu
					displayType="accordion"
					onAddToCart={addItem}
					showPrices={true}
					showDescription={true}
					requireLocation={true}
					itemLinkPrefix="/menu"
					accordionItemClasses={FRONTERA_MENU_ACCORDION_ITEM_CLASSES}
					loadingClassNames={{
						root: "border-[#d8c2a5]/25 bg-[#262524]",
						text: "text-white/80",
					}}
					className="font-[family-name:var(--font-body),cursive] [&_button]:text-left"
				/>
			</div>
		</div>
	);
}
