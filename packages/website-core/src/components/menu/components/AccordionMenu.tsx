import React from "react";
import { Accordion, AccordionItem } from "@heroui/react";
import { NavArrowDown, PlusCircle } from "iconoir-react";
import type { MenuItem, Category } from "@zorgo/universal/interfaces";
import type { MenuTheme } from "../../../theme";
import { getItemPriceDisplay } from "../../../utils/menuUtils";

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
}: AccordionMenuProps) {
	return (
		<div
			className={className}
			style={{ backgroundColor: resolvedTheme.background }}>
			{menuContent || (
				<Accordion selectionMode="multiple" defaultExpandedKeys={["1"]}>
					{categories.map((category: Category, index: number) => {
						const categoryItems = menu.filter(
							(item) => item.category_id === category.category_id
						);

						if (categoryItems.length === 0) return null;

						return (
							<AccordionItem
								key={category.category_id.toString()}
								aria-label={category.name}
								className="px-2 py-1"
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
									{categoryItems.map((item: MenuItem) => (
										<div
											key={item.base_item_id}
											onClick={() => handleItemClick(item)}
											className="flex items-center justify-between py-1 px-2 border-b last:border-0"
											style={{
												backgroundColor: resolvedTheme.cardBackground,
												borderColor: resolvedTheme.border,
											}}>
											<div className="flex-1">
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
												<button
													onClick={(e) => handlePlusClick(item, e)}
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
												</button>
											</div>
										</div>
									))}
								</div>
							</AccordionItem>
						);
					})}
				</Accordion>
			)}
		</div>
	);
}
