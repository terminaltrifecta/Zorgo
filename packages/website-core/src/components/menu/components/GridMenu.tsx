// import React from "react";
// import { PlusCircle } from "iconoir-react";
// import type { MenuItem, Category } from "@zorgo/universal/interfaces";
// import type { MenuTheme } from "../../../theme";

// interface GridMenuProps {
// 	menu: MenuItem[];
// 	categories: Category[];
// 	resolvedTheme: Required<MenuTheme>;
// 	handleItemClick: (item: MenuItem) => void;
// 	handlePlusClick: (item: MenuItem, e: React.MouseEvent) => void;
// 	formatPrice: (price: number) => string;
// 	getItemDescription: (item: MenuItem) => string | null;
// 	showPrices: boolean;
// 	showDescription: boolean;
// 	className: string;
// 	menuContent: React.ReactNode | null;
// }

// export default function GridMenu({
// 	menu,
// 	categories,
// 	resolvedTheme,
// 	handleItemClick,
// 	handlePlusClick,
// 	formatPrice,
// 	getItemDescription,
// 	showPrices,
// 	showDescription,
// 	className,
// 	menuContent,
// }: GridMenuProps) {
// 	const priceStyle = { color: resolvedTheme.textPrimary };
// 	const descriptionStyle = { color: resolvedTheme.textSecondary };

// 	return (
// 		<div
// 			className={className}
// 			style={{ backgroundColor: resolvedTheme.background }}>
// 			{menuContent || (
// 				<div className="space-y-20 py-8 px-4">
// 					{categories.map((category: Category) => {
// 						const categoryItems = menu.filter(
// 							(item) => item.category_id === category.category_id
// 						);

// 						if (categoryItems.length === 0) return null;

// 						return (
// 							<div key={category.category_id}>
// 								<div className="flex items-center gap-4 mb-8">
// 									<h3
// 										className="text-3xl font-bold tracking-tight"
// 										style={{ color: resolvedTheme.textPrimary }}>
// 										{category.name}
// 									</h3>
// 									<div
// 										className="h-px flex-1 opacity-20"
// 										style={{ backgroundColor: resolvedTheme.textPrimary }}
// 									/>
// 								</div>

// 								{/* Responsive grid: 2 cols on mobile (2.5 feel), 3 on md, 4 on lg */}
// 								<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 md:gap-6">
// 									{categoryItems.map((item: MenuItem) => (
// 										<div
// 											key={item.item_id}
// 											onClick={() => handleItemClick(item)}
// 											className="group relative flex flex-col rounded-3xl transition-all duration-300 hover:-translate-y-1 cursor-pointer h-full border border-transparent hover:border-opacity-20 hover:shadow-lg overflow-hidden"
// 											style={{
// 												backgroundColor: resolvedTheme.cardBackground,
// 												boxShadow: "0 4px 20px -8px rgba(0, 0, 0, 0.05)",
// 												borderColor: resolvedTheme.border,
// 											}}>
// 											<div className="flex flex-col h-full p-5">
// 												{/* Top Section: Name & Description */}
// 												<div className="mb-4">
// 													<h4
// 														className="font-bold text-base sm:text-lg leading-snug mb-2"
// 														style={{ color: resolvedTheme.textPrimary }}>
// 														{item.name}
// 													</h4>

// 													{showDescription && getItemDescription(item) && (
// 														<p
// 															className="text-xs sm:text-sm leading-relaxed opacity-60 line-clamp-3"
// 															style={descriptionStyle}>
// 															{getItemDescription(item)}
// 														</p>
// 													)}
// 												</div>

// 												{/* Bottom Section: Price & Action */}
// 												<div className="mt-auto flex items-end justify-between gap-2">
// 													{showPrices && (
// 														<span
// 															className="font-semibold text-base sm:text-lg"
// 															style={priceStyle}>
// 															{formatPrice(item.price)}
// 														</span>
// 													)}

// 													<button
// 														onClick={(e) => {
// 															e.stopPropagation();
// 															handlePlusClick(item, e);
// 														}}
// 														className="min-w-[40px] min-h-[40px] w-[40px] h-[40px] rounded-full flex shrink-0 items-center justify-center shadow-sm transition-all duration-200 hover:scale-105 active:scale-95 p-0"
// 														style={{
// 															backgroundColor: resolvedTheme.accent,
// 															color: "#fff",
// 														}}
// 														aria-label="Add to cart">
// 														<PlusCircle
// 															width={20}
// 															height={20}
// 															strokeWidth={2}
// 														/>
// 													</button>
// 												</div>
// 											</div>
// 										</div>
// 									))}
// 								</div>
// 							</div>
// 						);
// 					})}
// 				</div>
// 			)}
// 		</div>
// 	);
// }
