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
import { useCheckoutToneStyles } from "../checkout/CheckoutToneContext";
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
	const t = useCheckoutToneStyles();
	return (
		<div className={t.stepperWrap}>
			<button
				type="button"
				className={t.stepperBtnLeft}
				onClick={onDecrease}
				aria-label="Decrease quantity">
				−
			</button>
			<div className={t.stepperMid}>{value}</div>
			<button
				type="button"
				className={t.stepperBtnRight}
				onClick={onIncrease}
				aria-label="Increase quantity">
				+
			</button>
		</div>
	);
}

export function CartItemCard({ item, index }: CartItemCardProps) {
	const t = useCheckoutToneStyles();
	const total = calculateItemPrice(item);
	const { updateItem, removeItem } = useCart();
	const { items: menuItems } = useMenu();
	const menuItem = menuItems.find((m: MenuItem) =>
		m.variants.some((v) => v.item_id === item.item_id),
	);

	return (
		<div className={t.itemCard}>
			<div className="flex justify-between items-start gap-3">
				<div className="flex flex-col min-w-0 gap-0.5">
					<div className={t.itemName}>{item.name}</div>
					<div className={t.itemPrice}>${(total / 100).toFixed(2)}</div>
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
						className={t.removeBtn}
						onClick={() => removeItem(index)}
						aria-label="Remove item">
						<Xmark width={24} height={24} strokeWidth={2.2} />
					</button>
				</div>
			</div>

			{item.selections && item.selections.length > 0 && (
				<div className={t.selectionBox}>
					{item.selections.map((selection: RuleSelection) => (
						<div key={selection.rule_id} className="space-y-1">
							<div className={t.selectionRuleLabel}>
								{
									menuItem?.rules.find(
										(rule: Rule) => rule.rule_id === selection.rule_id,
									)?.group_name
								}
							</div>
							<div className="space-y-0.5">
								{selection.selections.map((sel: Selection) => (
									<div key={sel.id} className={t.selectionRow}>
										<span>{sel.name}</span>
										{sel.upcharge != null && sel.upcharge > 0 && (
											<span className={t.selectionUpcharge}>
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
				<div className={t.removedBox}>
					<div className={t.removedLabel}>Removed</div>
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
									<span className={t.removedRow}>
										No {component.name}
										{component.upcharge != null &&
											component.upcharge > 0 &&
											` — $${(component.upcharge / 100).toFixed(2)}`}
									</span>
									<button
										type="button"
										className={t.removedRestore}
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
				<div className={t.commentsBox}>
					<span className={t.commentsLabel}>Instructions: </span>
					{item.comments}
				</div>
			)}
		</div>
	);
}
