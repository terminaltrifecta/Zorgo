"use client";

import React, { useMemo, useState, useEffect } from "react";
import { Accordion, AccordionItem } from "@heroui/react";
import { NavArrowDown, PlusCircle } from "iconoir-react";
import { useGetMenu, useGetCategoryData, LocationStore } from "@zorgo";
import { useItemCustomization } from "../hooks/useItemCustomization";
import { useLocationSelection } from "../hooks/useLocationSelection";
import type { MenuItem, Category, OrderItem } from "@zorgo/universal/interfaces";
import { DEFAULT_THEME, MenuTheme } from "../theme";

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
}

export function Menu({
	displayType = "accordion",
	onItemClick,
	onAddToCart,
	onItemCustomize,
	onLocationSelect,
	filterItems,
	className = "",
	showPrices = true,
	showDescription = true,
	requireLocation = true,
	theme,
}: MenuProps) {
	const menu = useGetMenu();
	const categories = useGetCategoryData();
	const selectedLocation = LocationStore((state) => state.selectedLocation);
	const locationSelection = useLocationSelection(requireLocation);
	const resolvedTheme = useMemo(
		() => ({ ...DEFAULT_THEME, ...(theme || {}) }),
		[theme]
	);

	useEffect(() => {
		// Trigger location selection callback when location is required but not selected
		if (locationSelection.shouldShowModal && onLocationSelect) {
			onLocationSelect();
		}
	}, [locationSelection.shouldShowModal, onLocationSelect]);

	const menuContent =
		menu.length === 0 && categories.length === 0 ? (
			<div
				className="flex items-center justify-center p-8 rounded-lg border"
				style={{ backgroundColor: resolvedTheme.cardBackground, borderColor: resolvedTheme.border }}
			>
				<div className="text-gray-600">Loading menu...</div>
			</div>
		) : null;

	const filteredMenu = useMemo(() => {
		if (!filterItems) return menu;
		return menu.filter(filterItems);
	}, [menu, filterItems]);

	const handleItemClick = (item: MenuItem) => {
		if (onItemClick) {
			onItemClick(item);
		}
	};

	const handlePlusClick = (item: MenuItem, e: React.MouseEvent) => {
		e.stopPropagation();
		if (onItemCustomize) {
			onItemCustomize(item);
		} else if (onAddToCart) {
			// Fallback: add directly to cart if no customization handler
			onAddToCart({
				item_id: item.item_id,
				name: item.name,
				quantity: 1,
				price: item.price,
				components: item.components.map((c) => ({
					...c,
					quantity_servings: c.servings_per_item,
				})),
				selections: [],
				comments: "",
			});
		}
	};

	const formatPrice = (price: number) => {
		return `$${(price / 100).toFixed(2)}`;
	};

	const getItemDescription = (item: MenuItem) => {
		if (!showDescription || !item.components || item.components.length === 0) {
			return null;
		}
		return item.components
			.slice(0, 3)
			.map((comp) => comp.name)
			.join(", ");
	};

	const cardStyle = {
		backgroundColor: resolvedTheme.cardBackground,
		borderColor: resolvedTheme.border,
	};

	const priceStyle = { color: resolvedTheme.textPrimary };
	const descriptionStyle = { color: resolvedTheme.textSecondary };

	if (displayType === "accordion") {
		return (
			<div className={className} style={{ backgroundColor: resolvedTheme.background }}>
				{menuContent || (
					<Accordion selectionMode="multiple" defaultExpandedKeys={["1"]}>
					{categories.map((category: Category, index: number) => {
						const categoryItems = menu.filter((item) => item.category_id === category.category_id);

						if (categoryItems.length === 0) return null;

						return (
							<AccordionItem
								key={category.category_id.toString()}
								aria-label={category.name}
                                className="px-2 py-1"
								indicator={({ isOpen }) => (
									<NavArrowDown width={20} height={20} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
								)}
								title={
									<span className="text-lg font-semibold">
										{category.name}
									</span>
								}
							>
								<div className="space-y-2">
									{categoryItems.map((item: MenuItem) => (
										<div
											key={item.item_id}
											onClick={() => handleItemClick(item)}
											className="flex items-center justify-between py-1 px-2 border-b last:border-0"
											style={{
                                                backgroundColor: resolvedTheme.cardBackground,
                                                borderColor: resolvedTheme.border
                                            }}
										>
											<div className="flex-1">
												<div className="font-medium" style={{ color: resolvedTheme.textPrimary }}>
													{item.name}
												</div>
												{showDescription && getItemDescription(item) && (
													<div className="text-sm" style={{ color: resolvedTheme.textSecondary }}>
														{getItemDescription(item)}
													</div>
												)}
											</div>
											<div className="flex items-center gap-3">
												{showPrices && (
													<div className="font-semibold text-lg" style={{ color: resolvedTheme.textPrimary }}>
														{formatPrice(item.price)}
													</div>
												)}
												<button
													onClick={(e) => handlePlusClick(item, e)}
													className="flex items-center justify-center rounded-full transition-transform hover:scale-110 p-0"
													style={{
														color: resolvedTheme.accent,
														backgroundColor: "transparent",
													}}
													aria-label="Add to cart"
												>
													<PlusCircle width={24} height={24} strokeWidth={1.5} />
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

	if (displayType === "grid") {
		return (
			<div className={className} style={{ backgroundColor: resolvedTheme.background }}>
				{menuContent || (
					<div className="space-y-20 py-8 px-4">
						{categories.map((category: Category) => {
							const categoryItems = filteredMenu.filter(
								(item) => item.category_id === category.category_id
							);

							if (categoryItems.length === 0) return null;

							return (
								<div key={category.category_id}>
									<div className="flex items-center gap-4 mb-8">
										<h3 
											className="text-3xl font-bold tracking-tight" 
											style={{ color: resolvedTheme.textPrimary }}
										>
											{category.name}
										</h3>
										<div className="h-px flex-1 opacity-20" style={{ backgroundColor: resolvedTheme.textPrimary }} />
									</div>
									
									{/* Responsive grid: 2 cols on mobile (2.5 feel), 3 on md, 4 on lg */}
									<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
										{categoryItems.map((item: MenuItem) => (
											<div
												key={item.item_id}
												onClick={() => handleItemClick(item)}
												className="group relative flex flex-col rounded-3xl transition-all duration-300 hover:-translate-y-1 cursor-pointer h-full border border-transparent hover:border-opacity-20 hover:shadow-lg overflow-hidden"
												style={{
													backgroundColor: resolvedTheme.cardBackground,
													boxShadow: "0 4px 20px -8px rgba(0, 0, 0, 0.05)",
													borderColor: resolvedTheme.border
												}}
											>
												<div className="flex flex-col h-full p-5">
													{/* Top Section: Name & Description */}
													<div className="mb-4">
														<h4 
															className="font-bold text-base sm:text-lg leading-snug mb-2" 
															style={{ color: resolvedTheme.textPrimary }}
														>
															{item.name}
														</h4>

														{showDescription && getItemDescription(item) && (
															<p className="text-xs sm:text-sm leading-relaxed opacity-60 line-clamp-3" style={descriptionStyle}>
																{getItemDescription(item)}
															</p>
														)}
													</div>

													{/* Bottom Section: Price & Action */}
													<div className="mt-auto flex items-end justify-between gap-2">
														{showPrices && (
															<span className="font-semibold text-base sm:text-lg" style={priceStyle}>
																{formatPrice(item.price)}
															</span>
														)}
														
														<button
															onClick={(e) => {
																e.stopPropagation();
																handlePlusClick(item, e);
															}}
															className="min-w-[40px] min-h-[40px] w-[40px] h-[40px] rounded-full flex shrink-0 items-center justify-center shadow-sm transition-all duration-200 hover:scale-105 active:scale-95 p-0"
															style={{
																backgroundColor: resolvedTheme.accent,
																color: "#fff",
															}}
															aria-label="Add to cart"
														>
															<PlusCircle width={20} height={20} strokeWidth={2} />
														</button>
													</div>
												</div>
											</div>
										))}
									</div>
								</div>
							);
						})}
					</div>
				)}
			</div>
		);
	}

	// Flatlist (Upscale / Simple)
	return (
		<div className={className} style={{ backgroundColor: resolvedTheme.background }}>
			{menuContent || (
				<div className="max-w-4xl mx-auto space-y-24 py-16 px-6">
					{categories.map((category: Category) => {
						const categoryItems = filteredMenu.filter(
							(item) => item.category_id === category.category_id
						);

						if (categoryItems.length === 0) return null;

						return (
							<div key={category.category_id}>
								<div className="flex flex-col items-center mb-16">
									<h3 
										className="text-3xl md:text-4xl font-light tracking-[0.2em] uppercase text-center mb-4" 
										style={{ color: resolvedTheme.textPrimary }}
									>
										{category.name}
									</h3>
									<div className="w-16 h-[1px] opacity-50" style={{ backgroundColor: resolvedTheme.accent }} />
								</div>
								
								<div className="space-y-12">
									{categoryItems.map((item: MenuItem) => (
										<div
											key={item.item_id}
											onClick={() => handleItemClick(item)}
											className="group cursor-pointer"
										>
											<div className="flex items-baseline justify-between mb-3">
												<h4 
													className="text-xl font-medium tracking-wide pr-4 z-10" 
													style={{ color: resolvedTheme.textPrimary }}
												>
													{item.name}
												</h4>
												
												{/* Connecting line */}
												<div className="flex-grow border-b border-dotted opacity-30 mx-4 relative -top-1" style={{ borderColor: resolvedTheme.textSecondary }} />

												<div className="flex items-center gap-6 pl-4 z-10">
													{showPrices && (
														<span className="text-xl font-light" style={priceStyle}>
															{formatPrice(item.price)}
														</span>
													)}
													
													<button
														onClick={(e) => {
															e.stopPropagation();
															handlePlusClick(item, e);
														}}
														className="min-w-[32px] min-h-[32px] w-[32px] h-[32px] rounded-full flex shrink-0 items-center justify-center border transition-all duration-200 hover:bg-opacity-10 hover:scale-110 p-0"
														style={{ 
															borderColor: resolvedTheme.accent,
															color: resolvedTheme.accent 
														}}
														aria-label="Add to cart"
													>
														<PlusCircle width={16} height={16} strokeWidth={1.5} />
													</button>
												</div>
											</div>
											
											{showDescription && getItemDescription(item) && (
												<div className="pr-24">
													<p className="text-base italic opacity-70 font-light leading-relaxed max-w-2xl" style={descriptionStyle}>
														{getItemDescription(item)}
													</p>
												</div>
											)}
										</div>
									))}
								</div>
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}
