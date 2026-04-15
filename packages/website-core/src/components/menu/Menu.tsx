"use client";

import React, { useMemo, useState, useEffect } from "react";
import { useMenu } from "../../hooks/useMenu";
import { useLocation } from "../../hooks/useLocation";
import { getItemDescription, getDefaultVariant } from "../../utils/menuUtils";
import type {
	MenuItem,
	Category,
	OrderItem,
} from "@zorgo/universal/interfaces";
import { DEFAULT_THEME, MenuTheme } from "../../theme";
import type { MenuAccordionItemClasses } from "./accordionItemClasses";
import AccordionMenu from "./components/AccordionMenu";
import { RecommendationPanel } from "../recommendation/RecommendationPanel";
import { MenuPromotionsHeader } from "../promotions/MenuPromotionsHeader";

export type { MenuAccordionItemClasses } from "./accordionItemClasses";
export {
	MENU_ACCORDION_NEUTRAL_ITEM_CLASSES,
	mergeMenuAccordionItemClasses,
} from "./accordionItemClasses";
// import GridMenu from "./components/GridMenu";
// import FlatListMenu from "./components/FlatListMenu";

export type MenuDisplayType = "accordion" | "grid" | "flatlist";

export interface MenuProps {
	displayType?: MenuDisplayType;
	onItemClick?: (item: MenuItem) => void;
	onAddToCart?: (orderItem: OrderItem) => void;
	onItemCustomize?: (item: MenuItem) => void;
	onLocationSelect?: () => void;
	filterItems?: (item: MenuItem) => boolean;
	className?: string;
	showPrices?: boolean;
	showDescription?: boolean;
	requireLocation?: boolean;
	theme?: MenuTheme;
	/** Passed to HeroUI `Accordion` as `itemClasses` (per-item slot class names). */
	accordionItemClasses?: MenuAccordionItemClasses;
	/** HeroUI accordion divider between categories. Default false (neutral). */
	accordionShowDivider?: boolean;
	itemLinkPrefix?: string;
	getItemHref?: (item: MenuItem) => string;
}

export function Menu({
	displayType = "accordion",
	onItemClick,
	onAddToCart,
	onItemCustomize,
	onLocationSelect,
	className = "",
	showPrices = true,
	showDescription = true,
	requireLocation = true,
	theme,
	accordionItemClasses,
	accordionShowDivider = false,
	itemLinkPrefix,
	getItemHref,
}: MenuProps) {
	const { items: menu, categories } = useMenu();
	const { selectedLocation, shouldShowLocationModal } =
		useLocation(requireLocation);
	const resolvedTheme = useMemo(
		() => ({ ...DEFAULT_THEME, ...(theme || {}) }),
		[theme],
	);

	useEffect(() => {
		if (shouldShowLocationModal && onLocationSelect) {
			onLocationSelect();
		}
	}, [shouldShowLocationModal, onLocationSelect]);

	const menuContent =
		menu.length === 0 && categories.length === 0 ? (
			<div
				className="flex items-center justify-center p-8 rounded-lg border"
				style={{
					backgroundColor: resolvedTheme.cardBackground,
					borderColor: resolvedTheme.border,
				}}>
				<div style={{ color: resolvedTheme.textSecondary }}>Loading menu...</div>
			</div>
		) : null;

	function handleItemClick(item: MenuItem) {
		if (onItemClick) {
			onItemClick(item);
		}
	}

	function handlePlusClick(item: MenuItem, e: React.MouseEvent) {
		e.stopPropagation();
		if (onItemCustomize) {
			// Always trigger customization modal, which will handle variant selection
			onItemCustomize(item);
		} else if (onAddToCart) {
			// Fallback: if single variant, add directly to cart; otherwise trigger customization
			const defaultVariant = getDefaultVariant(item);
			if (defaultVariant && item.variants && item.variants.length === 1) {
				// Single variant - add directly
				onAddToCart({
					item_id: defaultVariant.item_id,
					name: defaultVariant.name,
					quantity: 1,
					price: defaultVariant.price,
					components: (defaultVariant.components || []).map((c) => ({
						...c,
						quantity_servings: c.servings_per_item ?? 1,
					})),
					selections: [],
					comments: "",
				});
			} else {
				// Multiple variants - should trigger customization modal
				// If no onItemCustomize handler, we can't proceed
				console.warn(
					"Item has multiple variants but no customization handler provided",
				);
			}
		}
	}

	function formatPrice(price: number) {
		return `$${(price / 100).toFixed(2)}`;
	}

	function getItemDescriptionForDisplay(item: MenuItem) {
		if (!showDescription) {
			return null;
		}
		return getItemDescription(item);
	}

	const recommendationUrlResolver = useMemo(() => {
		if (getItemHref) {
			return getItemHref;
		}

		if (itemLinkPrefix) {
			return (item: MenuItem) => `${itemLinkPrefix}/${item.base_item_id}`;
		}

		return undefined;
	}, [getItemHref, itemLinkPrefix]);

	const baseProps = {
		categories,
		resolvedTheme,
		handleItemClick,
		handlePlusClick,
		formatPrice,
		getItemDescription: getItemDescriptionForDisplay,
		showPrices,
		showDescription,
		className,
		menuContent,
		accordionItemClasses,
		accordionShowDivider,
		itemLinkPrefix,
		getItemHref,
	};

	return (
		<>
			<RecommendationPanel urlResolver={recommendationUrlResolver} />
			<AccordionMenu {...baseProps} menu={menu} />
		</>
	);

	// if (displayType === "grid") {
	// 	return <GridMenu {...baseProps} menu={filteredMenu} />;
	// }

	// // Flatlist (Upscale / Simple)
	// return <FlatListMenu {...baseProps} menu={filteredMenu} />;
}
