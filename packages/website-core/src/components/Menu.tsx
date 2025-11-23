"use client";

import React, { useMemo, useState, useEffect } from "react";
import { Accordion, AccordionItem } from "@heroui/react";
import { PlusCircle } from "iconoir-react";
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
											className="flex items-center justify-between p-3 rounded-lg border"
											style={cardStyle}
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
													<div className="font-semibold" style={{ color: resolvedTheme.textPrimary }}>
														{formatPrice(item.price)}
													</div>
												)}
												<button
													onClick={(e) => handlePlusClick(item, e)}
													className="flex items-center justify-center w-8 h-8 rounded-full border"
													style={{
														borderColor: resolvedTheme.accent,
														color: resolvedTheme.accent,
														backgroundColor: resolvedTheme.background,
													}}
													aria-label="Add to cart"
												>
													<PlusCircle width={16} height={16} strokeWidth={2} />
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
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
						{filteredMenu.map((item: MenuItem) => (
							<div
								key={item.item_id}
								onClick={() => handleItemClick(item)}
								className="p-4 rounded-lg border relative"
								style={cardStyle}
							>
								<div className="flex flex-col h-full">
									<h4 className="font-bold  text-lg mb-2" style={{ color: resolvedTheme.textPrimary }}>
										{item.name}
									</h4>
									{showDescription && getItemDescription(item) && (
										<p className="text-sm mb-3 flex-1" style={descriptionStyle}>
											{getItemDescription(item)}
										</p>
									)}
									<div className="flex items-center justify-between mt-auto">
										{showPrices && (
											<div className="text-2xl font-bold" style={priceStyle}>
												{formatPrice(item.price)}
											</div>
										)}
										<button
											onClick={(e) => {
												e.stopPropagation();
												handlePlusClick(item, e);
											}}
											className="flex items-center justify-center w-8 h-8 rounded-full border ml-auto"
											style={{
												borderColor: resolvedTheme.accent,
												color: resolvedTheme.accent,
												backgroundColor: resolvedTheme.background,
											}}
											aria-label="Add to cart"
										>
											<PlusCircle width={16} height={16} strokeWidth={2} />
										</button>
									</div>
								</div>
							</div>
						))}
					</div>
				)}
			</div>
		);
	}

	return (
		<div className={className} style={{ backgroundColor: resolvedTheme.background }}>
			{menuContent || (
				<div className="space-y-2">
					{filteredMenu.map((item: MenuItem) => (
						<div
							key={item.item_id}
							onClick={() => handleItemClick(item)}
							className="flex items-center justify-between p-4 rounded-lg border"
							style={cardStyle}
						>
							<div className="flex-1">
								<div className="font-medium" style={{ color: resolvedTheme.textPrimary }}>
									{item.name}
								</div>
								{showDescription && getItemDescription(item) && (
									<div className="text-sm mt-1" style={{ color: resolvedTheme.textSecondary }}>
										{getItemDescription(item)}
									</div>
								)}
							</div>
							<div className="flex items-center gap-3">
								{showPrices && (
									<div className="font-semibold" style={priceStyle}>
										{formatPrice(item.price)}
									</div>
								)}
								<button
									onClick={(e) => {
										e.stopPropagation();
										handlePlusClick(item, e);
									}}
									className="flex items-center justify-center w-8 h-8 rounded-full border"
									style={{
										borderColor: resolvedTheme.accent,
										color: resolvedTheme.accent,
										backgroundColor: resolvedTheme.background,
									}}
									aria-label="Add to cart"
								>
									<PlusCircle width={16} height={16} strokeWidth={2} />
								</button>
							</div>
						</div>
					))}
				</div>
			)}
		</div>
	);
}
