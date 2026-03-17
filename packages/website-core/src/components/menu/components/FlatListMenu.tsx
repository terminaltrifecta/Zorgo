// import React from "react";
// import { PlusCircle } from "iconoir-react";
// import type { MenuItem, Category } from "@zorgo/universal/interfaces";
// import type { MenuTheme } from "../../../theme";

// interface FlatListMenuProps {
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

// export default function FlatListMenu({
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
// }: FlatListMenuProps) {
// 	const priceStyle = { color: resolvedTheme.textPrimary };
// 	const descriptionStyle = { color: resolvedTheme.textSecondary };

// 	return (
// 		<div
// 			className={className}
// 			style={{ backgroundColor: resolvedTheme.background }}>
// 			{menuContent || (
// 				<div className="max-w-4xl mx-auto space-y-24 py-16 px-6">
// 					{categories.map((category: Category) => {
// 						const categoryItems = menu.filter(
// 							(item) => item.category_id === category.category_id
// 						);

// 						if (categoryItems.length === 0) return null;

// 						return (
// 							<div key={category.category_id}>
// 								<div className="flex flex-col items-center mb-16">
// 									<h3
// 										className="text-3xl md:text-4xl font-light tracking-[0.2em] uppercase text-center mb-4"
// 										style={{ color: resolvedTheme.textPrimary }}>
// 										{category.name}
// 									</h3>
// 									<div
// 										className="w-16 h-[1px] opacity-50"
// 										style={{ backgroundColor: resolvedTheme.accent }}
// 									/>
// 								</div>

// 								<div className="space-y-12">
// 									{categoryItems.map((item: MenuItem) => (
// 										<div
// 											key={item.base_item_id}
// 											onClick={() => handleItemClick(item)}
// 											className="group cursor-pointer">
// 											<div className="flex items-baseline justify-between mb-3">
// 												<h4
// 													className="text-xl font-medium tracking-wide pr-4 z-10"
// 													style={{ color: resolvedTheme.textPrimary }}>
// 													{item.name}
// 												</h4>

// 												{/* Connecting line */}
// 												<div
// 													className="flex-grow border-b border-dotted opacity-30 mx-4 relative -top-1"
// 													style={{ borderColor: resolvedTheme.textSecondary }}
// 												/>

// 												<div className="flex items-center gap-6 pl-4 z-10">
// 													{showPrices && (
// 														<span
// 															className="text-xl font-light"
// 															style={priceStyle}>
// 															{formatPrice(item.price)}
// 														</span>
// 													)}

// 													<button
// 														onClick={(e) => {
// 															e.stopPropagation();
// 															handlePlusClick(item, e);
// 														}}
// 														className="min-w-[32px] min-h-[32px] w-[32px] h-[32px] rounded-full flex shrink-0 items-center justify-center border transition-all duration-200 hover:bg-opacity-10 hover:scale-110 p-0"
// 														style={{
// 															borderColor: resolvedTheme.accent,
// 															color: resolvedTheme.accent,
// 														}}
// 														aria-label="Add to cart">
// 														<PlusCircle
// 															width={16}
// 															height={16}
// 															strokeWidth={1.5}
// 														/>
// 													</button>
// 												</div>
// 											</div>

// 											{showDescription && getItemDescription(item) && (
// 												<div className="pr-24">
// 													<p
// 														className="text-base italic opacity-70 font-light leading-relaxed max-w-2xl"
// 														style={descriptionStyle}>
// 														{getItemDescription(item)}
// 													</p>
// 												</div>
// 											)}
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
