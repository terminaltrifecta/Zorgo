"use client";

import React, { useMemo, useEffect } from "react";
import { useMenu } from "../../hooks/useMenu";
import { useLocation } from "../../hooks/useLocation";
import { getItemDescription, getDefaultVariant } from "../../utils/menuUtils";
import type {
	MenuItem,
	Category,
	OrderItem,
} from "@zorgo/universal/interfaces";
import AccordionMenu, {
	type MenuAccordionItemClasses,
	type MenuAccordionItemStyles,
} from "./components/AccordionMenu";
import { RecommendationPanel } from "../recommendation/RecommendationPanel";
import { MenuPromotionsHeader } from "../promotions/MenuPromotionsHeader";
import clsx, { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { CSSProperties } from "react";

function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

export type { MenuAccordionItemClasses, MenuAccordionItemStyles } from "./components/AccordionMenu";
export {
	ACCORDION_MENU_DEFAULT_SLOT_CLASSES,
	MENU_ACCORDION_NEUTRAL_ITEM_CLASSES,
	mergeMenuAccordionItemClasses,
} from "./components/AccordionMenu";

export type MenuDisplayType = "accordion" | "grid" | "flatlist";

/**
 * Shared menu: behavior lives here; styling comes from `accordionItemClasses`,
 * optional `accordionItemStyles`, and `loadingClassNames` / `loadingStyles` at the callsite.
 */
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
	accordionItemClasses?: MenuAccordionItemClasses;
	accordionItemStyles?: MenuAccordionItemStyles;
	/** HeroUI accordion divider between categories. Default false (neutral). */
	accordionShowDivider?: boolean;
	itemLinkPrefix?: string;
	getItemHref?: (item: MenuItem) => string;
	/** Empty / loading state: root slot. */
	loadingClassNames?: {
		root?: string;
		text?: string;
	};
	loadingStyles?: {
		root?: CSSProperties;
		text?: CSSProperties;
	};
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
	accordionItemClasses,
	accordionItemStyles,
	accordionShowDivider = false,
	itemLinkPrefix,
	getItemHref,
	loadingClassNames,
	loadingStyles,
}: MenuProps) {
	const { items: menu, categories } = useMenu();
	const { selectedLocation, shouldShowLocationModal } =
		useLocation(requireLocation);

	useEffect(() => {
		if (shouldShowLocationModal && onLocationSelect) {
			onLocationSelect();
		}
	}, [shouldShowLocationModal, onLocationSelect]);

	const menuContent =
		menu.length === 0 && categories.length === 0 ? (
			<div
				className={cn(
					"flex min-h-[6rem] items-center justify-center rounded-lg border border-transparent p-8",
					loadingClassNames?.root,
				)}
				style={loadingStyles?.root}>
				<div
					className={cn("text-sm", loadingClassNames?.text)}
					style={loadingStyles?.text}>
					Loading menu…
				</div>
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
			onItemCustomize(item);
		} else if (onAddToCart) {
			const defaultVariant = getDefaultVariant(item);
			if (defaultVariant && item.variants && item.variants.length === 1) {
				onAddToCart({
					item_id: defaultVariant.item_id,
					base_item_id: item.base_item_id,
					category_id: item.category_id,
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
		handleItemClick,
		handlePlusClick,
		formatPrice,
		getItemDescription: getItemDescriptionForDisplay,
		showPrices,
		showDescription,
		className,
		menuContent,
		accordionItemClasses,
		accordionItemStyles,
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
}
