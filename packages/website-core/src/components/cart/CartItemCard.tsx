"use client";

import React from "react";
import { Xmark } from "iconoir-react";
import type {
	MenuItem,
	OrderComponent,
	OrderItem,
	Rule,
	RuleSelection,
	Selection,
} from "@zorgo/universal/interfaces";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { useCart } from "../../hooks/useCart";
import { useMenu } from "../../hooks/useMenu";

export interface CartItemCardProps {
	item: OrderItem;
	index: number;
}

function QuantityStepper({
	value,
	onIncrease,
	onDecrease,
}: {
	value: number;
	onIncrease: () => void;
	onDecrease: () => void;
}) {
	return (
		<div className="flex items-center border-2 border-slate-200 rounded-full w-full max-w-[theme(spacing.96)] h-14">
			<button
				type="button"
				className="bg-white text-red-600 hover:text-black px-4 py-2 rounded-l-full h-full flex-1"
				onClick={onDecrease}
				aria-label="Decrease quantity">
				−
			</button>
			<div className="text-center text-md font-bold bg-white text-black py-2 w-12 flex items-center justify-center shrink-0">
				{value}
			</div>
			<button
				type="button"
				className="bg-white text-red-600 hover:text-black px-4 py-2 rounded-r-full h-full flex-1"
				onClick={onIncrease}
				aria-label="Increase quantity">
				+
			</button>
		</div>
	);
}

export function CartItemCard({ item, index }: CartItemCardProps) {
	const total = calculateItemPrice(item);
	const { updateItem, removeItem } = useCart();
	const { items: menuItems } = useMenu();
	const menuItem = menuItems.find((m: MenuItem) =>
		m.variants.some((v) => v.item_id === item.item_id),
	);

	return (
		<div className="bg-white border border-slate-200 rounded-xl px-4 py-4 space-y-3 shadow-sm">
			<div className="flex justify-between items-start gap-3">
				<div className="flex flex-col min-w-0 gap-0.5">
					<div className="text-lg font-semibold text-slate-900 leading-snug">
						{item.name}
					</div>
					<div className="text-slate-700 tabular-nums font-medium">
						${(total / 100).toFixed(2)}
					</div>
				</div>
				<div className="flex items-center gap-2 shrink-0">
					<QuantityStepper
						value={item.quantity}
						onIncrease={() =>
							updateItem({ ...item, quantity: item.quantity + 1 }, index)
						}
						onDecrease={() =>
							updateItem(
								{ ...item, quantity: Math.max(1, item.quantity - 1) },
								index,
							)
						}
					/>
					<button
						type="button"
						className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900"
						onClick={() => removeItem(index)}
						aria-label="Remove item">
						<Xmark width={24} height={24} strokeWidth={2.2} />
					</button>
				</div>
			</div>

			{item.selections && item.selections.length > 0 && (
				<div className="rounded-lg bg-slate-50/90 border border-slate-100 px-3 py-2.5 space-y-2.5">
					{item.selections.map((selection: RuleSelection) => (
						<div key={selection.rule_id} className="space-y-1">
							<div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
								{
									menuItem?.rules.find(
										(rule: Rule) => rule.rule_id === selection.rule_id,
									)?.group_name
								}
							</div>
							<div className="space-y-0.5">
								{selection.selections.map((sel: Selection) => (
									<div
										key={sel.id}
										className="flex flex-wrap items-baseline gap-x-2 text-sm text-slate-700"
									>
										<span>{sel.name}</span>
										{sel.upcharge != null && sel.upcharge > 0 && (
											<span className="text-slate-500 tabular-nums text-xs">
												+${(sel.upcharge / 100).toFixed(2)}
											</span>
										)}
									</div>
								))}
							</div>
						</div>
					))}
				</div>
			)}

			{item.components?.filter((c: OrderComponent) => c.quantity_servings === 0)
				.length ? (
				<div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-2 space-y-1.5">
					<div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
						Removed
					</div>
					{item.components
						?.filter((c: OrderComponent) => c.quantity_servings === 0)
						.map((component: OrderComponent) => {
							const componentIndex = item.components?.findIndex(
								(c) => c.id === component.id,
							);
							const variant = menuItem?.variants.find(
								(v) => v.item_id === item.item_id,
							);
							const originalComponent = variant?.components?.find(
								(c) => c.id === component.id,
							);
							return (
								<div
									key={component.id}
									className="flex items-center justify-between gap-2"
								>
									<span className="text-sm text-slate-500">
										No {component.name}
										{component.upcharge != null &&
											component.upcharge > 0 &&
											` — $${(component.upcharge / 100).toFixed(2)}`}
									</span>
									<button
										type="button"
										className="p-1.5 shrink-0 rounded-md hover:bg-white text-slate-500 hover:text-slate-800"
										onClick={() => {
											if (componentIndex === undefined || componentIndex === -1)
												return;
											updateItem(
												{
													...item,
													components: item.components?.map((c, idx) =>
														idx === componentIndex
															? {
																	...c,
																	quantity_servings:
																		originalComponent?.servings_per_item ?? 0,
																}
															: c,
													),
												},
												index,
											);
										}}
										aria-label={`Restore ${component.name}`}>
										<Xmark width={16} height={16} strokeWidth={2.2} />
									</button>
								</div>
							);
						})}
				</div>
			) : null}

			{item.comments && (
				<div className="border-t border-slate-100 pt-3 text-sm text-slate-600 italic leading-snug">
					<span className="not-italic font-medium text-slate-700">
						Instructions:{" "}
					</span>
					{item.comments}
				</div>
			)}
		</div>
	);
}
