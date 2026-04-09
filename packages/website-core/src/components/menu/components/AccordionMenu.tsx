"use client";

import React, { useState } from "react";
import type { Selection } from "@heroui/react";
import { Accordion, AccordionItem } from "@heroui/react";
import { NavArrowDown, PlusCircle } from "iconoir-react";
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
	const [selectedKeys, setSelectedKeys] = useState<Selection>(() =>
		getAccordionKeysForInitialOpen(menu, categories),
	);

	useMenuReturnFocus(menu);

	function resolveItemHref(item: MenuItem): string | null {
		if (getItemHref) return getItemHref(item);
		if (itemLinkPrefix) return `${itemLinkPrefix}/${item.base_item_id}`;
		return null;
	}

	return (
		<div
			className="p-2 rounded-xl"
			style={{ backgroundColor: resolvedTheme.background }}>
			{menuContent || (
				<Accordion
					selectionMode="multiple"
					selectedKeys={selectedKeys}
					onSelectionChange={setSelectedKeys}>
					{categories.map((category: Category) => {
						const categoryItems = menu.filter(
							(item) => item.category_id === category.category_id,
						);

						if (categoryItems.length === 0) return null;

						return (
							<AccordionItem
								key={category.category_id.toString()}
								aria-label={category.name}
								indicator={({ isOpen }) => (
									<NavArrowDown
										width={20}
										height={20}
										className={`transition-transform ${isOpen ? "rotate-180" : ""}`}
									/>
								)}
								title={
									<span className="text-lg font-semibold">{category.name}</span>
								}>
								<div className="space-y-2">
									{categoryItems.map((item: MenuItem) => {
										const rowElementId = menuItemRowElementId(item.base_item_id);
										const itemInner = (
											<>
												<div className="items-start flex flex-col text-left">
													<div
														className="font-medium"
														style={{ color: resolvedTheme.textPrimary }}>
														{item.name}
													</div>
													{showDescription && getItemDescription(item) && (
														<div
															className="text-sm"
															style={{ color: resolvedTheme.textSecondary }}>
															{getItemDescription(item)}
														</div>
													)}
												</div>
												<div className="flex items-center gap-3">
													{showPrices && (
														<div
															className="font-semibold text-lg"
															style={{ color: resolvedTheme.textPrimary }}>
															{getItemPriceDisplay(item)}
														</div>
													)}
													<div
														className="flex items-center justify-center rounded-full transition-transform hover:scale-110 p-0"
														style={{
															color: resolvedTheme.accent,
															backgroundColor: "transparent",
														}}
														aria-label="Add to cart">
														<PlusCircle
															width={24}
															height={24}
															strokeWidth={1.5}
														/>
													</div>
												</div>
											</>
										);

										const itemHref = resolveItemHref(item);
										if (itemHref) {
											return (
												<Link
													key={item.base_item_id}
													id={rowElementId}
													href={itemHref}
													className="flex items-center justify-between py-2 border-b last:border-0 w-full no-underline hover:opacity-80 transition-opacity"
													style={{
														backgroundColor: resolvedTheme.cardBackground,
														borderColor: resolvedTheme.border,
													}}>
													{itemInner}
												</Link>
											);
										}

										return (
											<button
												key={item.base_item_id}
												id={rowElementId}
												type="button"
												onClick={(e) => handlePlusClick(item, e)}
												className="flex items-center justify-between py-2 border-b last:border-0 w-full"
												style={{
													backgroundColor: resolvedTheme.cardBackground,
													borderColor: resolvedTheme.border,
												}}>
												{itemInner}
											</button>
										);
									})}
								</div>
							</AccordionItem>
						);
					})}
				</Accordion>
			)}
		</div>
	);
}
