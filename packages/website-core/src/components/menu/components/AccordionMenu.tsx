"use client";

import React, { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { NavArrowDown, Plus } from "iconoir-react";
import Link from "next/link";
import type { MenuItem, Category } from "@zorgo/universal/interfaces";
import {
	getAccordionKeysForInitialOpen,
	menuItemRowElementId,
	useMenuReturnFocus,
} from "../menuReturnFocus";
import clsx, { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

/** Per-slot Tailwind (or arbitrary) classes for the shared accordion menu layout. */
export type MenuAccordionItemClasses = Partial<{
	base: string;
	trigger: string;
	title: string;
	content: string;
	heading: string;
	indicator: string;
	titleWrapper: string;
	subtitle: string;
	startContent: string;
	categoryPanel: string;
	itemRow: string;
	itemLink: string;
	itemTitle: string;
	itemDescription: string;
	itemPrice: string;
	originalPrice: string;
	promoLabel: string;
	customizeLink: string;
}>;

/** Optional inline styles per accordion slot (sites supply at callsite). */
export type MenuAccordionItemStyles = Partial<
	Record<keyof MenuAccordionItemClasses, CSSProperties>
>;

/**
 * Structural defaults only (no brand colors). Merged with `accordionItemClasses` via
 * {@link mergeMenuAccordionItemClasses}.
 */
export const ACCORDION_MENU_DEFAULT_SLOT_CLASSES: MenuAccordionItemClasses = {
	base: "overflow-hidden rounded-3xl border border-transparent",
	trigger:
		"flex w-full items-center justify-between gap-4 p-4 text-left transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
	titleWrapper: "min-w-0",
	title: "text-base font-semibold tracking-tight",
	heading: "",
	subtitle: "",
	startContent: "",
	indicator: "shrink-0 transition-transform duration-200",
	categoryPanel: "",
	content: "space-y-2 px-4 pb-4",
	itemRow:
		"flex items-center gap-4 rounded-2xl border border-transparent px-2",
	itemLink:
		"flex-1 rounded-xl p-3 text-left no-underline transition-opacity hover:opacity-90",
	itemTitle: "text-sm font-semibold leading-tight",
	itemDescription: "mt-1.5 text-sm leading-snug",
	itemPrice: "shrink-0 text-sm font-semibold tabular-nums",
	originalPrice: "shrink-0 text-xs tabular-nums line-through opacity-60",
	promoLabel: "",
	customizeLink:
		"inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
};

/** @deprecated Use {@link ACCORDION_MENU_DEFAULT_SLOT_CLASSES}. */
export const MENU_ACCORDION_NEUTRAL_ITEM_CLASSES = ACCORDION_MENU_DEFAULT_SLOT_CLASSES;

export function mergeMenuAccordionItemClasses(
	overrides?: MenuAccordionItemClasses,
) {
	const d = ACCORDION_MENU_DEFAULT_SLOT_CLASSES;
	return {
		base: cn(d.base, overrides?.base),
		trigger: cn(d.trigger, overrides?.trigger),
		title: cn(d.title, overrides?.title),
		content: cn(d.content, overrides?.content),
		heading: cn(d.heading, overrides?.heading),
		indicator: cn(d.indicator, overrides?.indicator),
		titleWrapper: cn(d.titleWrapper, overrides?.titleWrapper),
		subtitle: cn(d.subtitle, overrides?.subtitle),
		startContent: cn(d.startContent, overrides?.startContent),
		categoryPanel: cn(d.categoryPanel, overrides?.categoryPanel),
		itemRow: cn(d.itemRow, overrides?.itemRow),
		itemLink: cn(d.itemLink, overrides?.itemLink),
		itemTitle: cn(d.itemTitle, overrides?.itemTitle),
		itemDescription: cn(d.itemDescription, overrides?.itemDescription),
		itemPrice: cn(d.itemPrice, overrides?.itemPrice),
		originalPrice: cn(d.originalPrice, overrides?.originalPrice),
		promoLabel: cn(d.promoLabel, overrides?.promoLabel),
		customizeLink: cn(d.customizeLink, overrides?.customizeLink),
	};
}

interface AccordionMenuProps {
	menu: MenuItem[];
	categories: Category[];
	handleItemClick: (item: MenuItem) => void;
	handlePlusClick: (item: MenuItem, e: React.MouseEvent) => void;
	formatPrice: (price: number) => string;
	getItemDescription: (item: MenuItem) => string | null;
	showPrices: boolean;
	showDescription: boolean;
	className: string;
	menuContent: React.ReactNode | null;
	accordionItemClasses?: MenuAccordionItemClasses;
	accordionItemStyles?: MenuAccordionItemStyles;
	accordionShowDivider?: boolean;
	itemLinkPrefix?: string;
	getItemHref?: (item: MenuItem) => string;
}

export default function AccordionMenu({
	menu,
	categories,
	handleItemClick,
	handlePlusClick: _handlePlusClick,
	formatPrice: _formatPrice,
	getItemDescription,
	showPrices,
	showDescription,
	className,
	menuContent,
	accordionItemClasses,
	accordionItemStyles,
	accordionShowDivider: _accordionShowDivider = false,
	itemLinkPrefix,
	getItemHref,
}: AccordionMenuProps) {
	const [openKeys, setOpenKeys] = useState<Set<string>>(() => new Set());
	const hasSeededInitialState = useRef(false);
	const s = accordionItemStyles;
	const slots = mergeMenuAccordionItemClasses(accordionItemClasses);

	useMenuReturnFocus(menu);

	useEffect(() => {
		if (hasSeededInitialState.current) return;
		if (menu.length === 0 || categories.length === 0) return;

		setOpenKeys(getAccordionKeysForInitialOpen(menu, categories));
		hasSeededInitialState.current = true;
	}, [menu, categories]);

	function resolveItemHref(item: MenuItem): string | null {
		if (getItemHref) return getItemHref(item);
		if (itemLinkPrefix) return `${itemLinkPrefix}/${item.base_item_id}`;
		return null;
	}

	function toggleCategory(categoryId: number): void {
		const key = String(categoryId);
		setOpenKeys((currentKeys) => {
			const nextKeys = new Set(currentKeys);
			if (nextKeys.has(key)) {
				nextKeys.delete(key);
			} else {
				nextKeys.add(key);
			}
			return nextKeys;
		});
	}

	return (
		<div className={cn("rounded-xl p-2", className)}>
			{menuContent || (
				<div className="space-y-3">
					{categories.map((category: Category) => {
						const categoryItems = menu.filter(
							(item) => item.category_id === category.category_id,
						);

						if (categoryItems.length === 0) return null;

						const categoryKey = String(category.category_id);
						const isOpen = openKeys.has(categoryKey);
						const triggerId = `menu-category-trigger-${categoryKey}`;
						const panelId = `menu-category-panel-${categoryKey}`;

						return (
							<section
								key={categoryKey}
								className={slots.base}
								style={s?.base}>
								<button
									id={triggerId}
									type="button"
									aria-expanded={isOpen}
									aria-controls={panelId}
									data-open={isOpen ? "true" : "false"}
									onClick={() => toggleCategory(category.category_id)}
									className={slots.trigger}
									style={s?.trigger}>
									<div
										className={slots.titleWrapper}
										style={s?.titleWrapper}>
										<div className={slots.title} style={s?.title}>
											{category.name}
										</div>
									</div>
									<NavArrowDown
										width={18}
										height={18}
										className={cn(
											slots.indicator,
											isOpen ? "rotate-180" : "",
										)}
										style={s?.indicator}
									/>
								</button>

								<div
									id={panelId}
									role="region"
									aria-labelledby={triggerId}
									className={cn(
										"grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out",
										isOpen
											? "grid-rows-[1fr] opacity-100"
											: "grid-rows-[0fr] opacity-80",
										slots.categoryPanel,
									)}
									style={s?.categoryPanel}>
									<div className="min-h-0">
										<div className={slots.content} style={s?.content}>
											{categoryItems.map((item: MenuItem) => {
												const rowElementId = menuItemRowElementId(
													item.base_item_id,
												);
												const itemDescription = getItemDescription(item);
												const itemHref = resolveItemHref(item);

												if (!itemHref) {
													return null;
												}

												let displayPrice: string | null = null;
												let originalPrice: string | null = null;
												if (showPrices && item.variants?.length) {
													const minPrice = Math.min(...item.variants.map(v => v.price));
													const minDisplayPrice = Math.min(...item.variants.map(v => v.display_price ?? v.price));
													const isDiscounted = minDisplayPrice < minPrice;
													if (isDiscounted) {
														displayPrice = `$${(minDisplayPrice / 100).toFixed(2)}`;
														originalPrice = `$${(minPrice / 100).toFixed(2)}`;
													} else {
														const maxPrice = Math.max(...item.variants.map(v => v.price));
														displayPrice = minPrice === maxPrice
															? `$${(minPrice / 100).toFixed(2)}`
															: `$${(minPrice / 100).toFixed(2)} - $${(maxPrice / 100).toFixed(2)}`;
													}
												}

												return (
													<div
														key={item.base_item_id}
														className={slots.itemRow}
														style={s?.itemRow}>
														<Link
															id={rowElementId}
															href={itemHref}
															onClick={() => handleItemClick(item)}
															className={slots.itemLink}
															style={s?.itemLink}>
															<div className="h-full flex-1">
																<div className="flex items-center justify-between gap-4">
																	<div>
																		<div
																			className={slots.itemTitle}
																			style={s?.itemTitle}>
																			{item.name}
																		</div>
																		{showDescription && itemDescription && (
																			<div
																				className={slots.itemDescription}
																				style={s?.itemDescription}>
																				{itemDescription}
																			</div>
																		)}
																		{item.active_promo_id && slots.promoLabel && (
																			<div
																				className={slots.promoLabel}
																				style={s?.promoLabel}
																			/>
																		)}
																	</div>
																	{displayPrice && (
																		<div className="flex shrink-0 flex-col items-end gap-0.5">
																			<span
																				className={slots.itemPrice}
																				style={s?.itemPrice}>
																				{displayPrice}
																			</span>
																			{originalPrice && (
																				<span
																					className={slots.originalPrice}
																					style={s?.originalPrice}>
																					{originalPrice}
																				</span>
																			)}
																		</div>
																	)}
																</div>
															</div>
														</Link>
														<Link
															href={itemHref}
															className={slots.customizeLink}
															style={s?.customizeLink}
															aria-label={`Customize ${item.name}`}>
															<Plus width={18} height={18} strokeWidth={2.1} />
														</Link>
													</div>
												);
											})}
										</div>
									</div>
								</div>
							</section>
						);
					})}
				</div>
			)}
		</div>
	);
}
