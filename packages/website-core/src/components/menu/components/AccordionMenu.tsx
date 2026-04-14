"use client";

import React, { useEffect, useRef, useState } from "react";
import { NavArrowDown, Plus } from "iconoir-react";
import Link from "next/link";
import type { MenuItem, Category } from "@zorgo/universal/interfaces";
import type { MenuTheme } from "../../../theme";
import { getItemPriceDisplay } from "../../../utils/menuUtils";
import {
	getAccordionKeysForInitialOpen,
	menuItemRowElementId,
	useMenuReturnFocus,
} from "../menuReturnFocus";

interface AccordionMenuProps {
	menu: MenuItem[];
	categories: Category[];
	resolvedTheme: Required<MenuTheme>;
	handleItemClick: (item: MenuItem) => void;
	handlePlusClick: (item: MenuItem, e: React.MouseEvent) => void;
	formatPrice: (price: number) => string;
	getItemDescription: (item: MenuItem) => string | null;
	showPrices: boolean;
	showDescription: boolean;
	className: string;
	menuContent: React.ReactNode | null;
	itemLinkPrefix?: string;
	getItemHref?: (item: MenuItem) => string;
}

export default function AccordionMenu({
	menu,
	categories,
	resolvedTheme,
	handleItemClick,
	handlePlusClick,
	formatPrice,
	getItemDescription,
	showPrices,
	showDescription,
	className,
	menuContent,
	itemLinkPrefix,
	getItemHref,
}: AccordionMenuProps) {
	const [openKeys, setOpenKeys] = useState<Set<string>>(() => new Set());
	const hasSeededInitialState = useRef(false);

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
		<div
			className={className}
			style={{ backgroundColor: resolvedTheme.background }}>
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
								className="overflow-hidden rounded-3xl border"
								style={{
									backgroundColor: resolvedTheme.cardBackground,
									borderColor: resolvedTheme.border,
								}}>
								<button
									id={triggerId}
									type="button"
									aria-expanded={isOpen}
									aria-controls={panelId}
									onClick={() => toggleCategory(category.category_id)}
									className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
									style={{
										color: resolvedTheme.textPrimary,
										backgroundColor: resolvedTheme.cardBackground,
									}}>
									<div className="min-w-0">
										<div className="text-base font-semibold tracking-tight">
											{category.name}
										</div>
									</div>
									<NavArrowDown
										width={18}
										height={18}
										className={`shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
									/>
								</button>

								<div
									id={panelId}
									role="region"
									aria-labelledby={triggerId}
									className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-80"}`}>
									<div className="min-h-0">
										<div
											className="space-y-2 px-4 pb-4"
											style={{ backgroundColor: resolvedTheme.background }}>
											{categoryItems.map((item: MenuItem) => {
												const rowElementId = menuItemRowElementId(item.base_item_id);
												const itemDescription = getItemDescription(item);
												const itemPrice = showPrices
													? getItemPriceDisplay(item)
													: null;
												const itemHref = resolveItemHref(item);

												const itemDetails = (
													<div className="min-w-0 flex-1">
														<div className="flex min-w-0 items-start justify-between gap-4">
															<div
																className="min-w-0 text-sm font-semibold leading-tight"
																style={{ color: resolvedTheme.textPrimary }}>
																{item.name}
															</div>
															{itemPrice && (
																<div
																	className="shrink-0 text-sm font-semibold tabular-nums"
																	style={{ color: resolvedTheme.textPrimary }}>
																	{itemPrice}
																</div>
															)}
														</div>
														{showDescription && itemDescription && (
															<div
																className="mt-1.5 text-sm leading-snug"
																style={{ color: resolvedTheme.textSecondary }}>
																{itemDescription}
															</div>
														)}
													</div>
												);

												const addButtonClasses =
													"inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2";

												if (itemHref) {
													return (
														<div
															key={item.base_item_id}
															className="flex items-start gap-4 rounded-2xl border px-4 py-4"
															style={{
																backgroundColor: resolvedTheme.cardBackground,
																borderColor: resolvedTheme.border,
															}}>
															<Link
																id={rowElementId}
																href={itemHref}
																onClick={() => handleItemClick(item)}
																className="min-w-0 flex-1 rounded-xl text-left no-underline transition-opacity hover:opacity-90">
																{itemDetails}
															</Link>
															<Link
																href={itemHref}
																className={addButtonClasses}
																style={{
																	backgroundColor: resolvedTheme.background,
																	borderColor: resolvedTheme.border,
																	color: resolvedTheme.textPrimary,
																}}
																aria-label={`Customize ${item.name}`}>
																<Plus width={18} height={18} strokeWidth={2.1} />
															</Link>
														</div>
													);
												}

												return (
													<div
														key={item.base_item_id}
														className="flex items-start gap-4 rounded-2xl border px-4 py-4"
														style={{
															backgroundColor: resolvedTheme.cardBackground,
															borderColor: resolvedTheme.border,
														}}>
														<button
															id={rowElementId}
															type="button"
															onClick={(e) => {
																handleItemClick(item);
																handlePlusClick(item, e);
															}}
															className="min-w-0 flex-1 rounded-xl text-left transition-opacity hover:opacity-90">
															{itemDetails}
														</button>
														<button
															type="button"
															onClick={(e) => handlePlusClick(item, e)}
															className={addButtonClasses}
															style={{
																backgroundColor: resolvedTheme.background,
																borderColor: resolvedTheme.border,
																color: resolvedTheme.textPrimary,
															}}
															aria-label={`Customize ${item.name}`}>
															<Plus width={18} height={18} strokeWidth={2.1} />
														</button>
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
