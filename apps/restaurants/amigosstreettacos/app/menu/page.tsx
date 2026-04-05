"use client";

import { useEffect, useState } from "react";
import ImageOverlay from "../components/ImageOverlay/ImageOverlay";
import LocationPopup from "../components/LocationPopup/LocationPopup";
import {
	Menu,
	useCart,
	useLocation,
	usePromotions,
	getPromotionDescription,
} from "@zorgo-website-core";
import { menuItemNameToSlug } from "@zorgo";

export default function MenuPage() {
	const { addItem } = useCart();
	const { activePromotions, appliedPromo, discountAmount } = usePromotions();
	const locationSelection = useLocation(true);
	const [showLocationPopup, setShowLocationPopup] = useState(false);

	// Filter promotions to only show automatic promotions
	const automaticPromotions = activePromotions.filter(
		(promo) => promo.is_automatic
	);

	useEffect(() => {
		if (locationSelection.shouldShowLocationModal) {
			setShowLocationPopup(true);
		}
	}, [locationSelection.shouldShowLocationModal]);

	return (
		<div className="d-grid">
			<ImageOverlay text="Our Menu" img="/static/assets/about/amigosgrub.jpg" />
			<div className="p-4 gap-y-4 grid">
				<LocationPopup
					show={showLocationPopup}
					onClose={() => setShowLocationPopup(false)}
				/>

				{automaticPromotions.length > 0 && (
					<div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
						<h3 className="text-lg font-bold text-amber-800 mb-2">
							Current Promotions
						</h3>
						<div className="grid gap-2 sm:grid-cols-2">
							{automaticPromotions.map((promo) => {
								const isApplied = appliedPromo?.id === promo.id;
								return (
									<div
										key={promo.id}
										className={`flex justify-between items-center p-3 rounded-lg border shadow-sm ${
											isApplied
												? "bg-green-50 border-green-200"
												: "bg-white border-amber-100"
										}`}
									>
										<div>
											<div className={`font-semibold ${
												isApplied ? "text-green-900" : "text-amber-900"
											}`}>
												{promo.name}
												{isApplied && (
													<span className="ml-2 text-xs text-green-600">
														(Applied)
													</span>
												)}
											</div>
											<div className={`text-xs mt-1 ${
												isApplied ? "text-green-700" : "text-amber-700"
											}`}>
												{getPromotionDescription(promo)}
											</div>
											{isApplied && discountAmount > 0 && (
												<div className="text-xs text-green-600 mt-1 font-medium">
													Discount: -${(discountAmount / 100).toFixed(2)}
												</div>
											)}
										</div>
									</div>
								);
							})}
						</div>
					</div>
				)}

				<Menu
					displayType="accordion"
					onAddToCart={addItem}
					onLocationSelect={() => setShowLocationPopup(true)}
					showPrices={true}
					showDescription={true}
					requireLocation={true}
					itemLinkPrefix="/menu"
					getItemHref={(item) => `/menu/${menuItemNameToSlug(item.name)}`}
				/>
			</div>
		</div>
	);
}
