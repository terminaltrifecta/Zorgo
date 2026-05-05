"use client";

import React, { useRef, useEffect, useCallback } from "react";
import { Xmark, EditPencil } from "iconoir-react";
import type {
	MenuItem,
	OrderComponent,
	OrderItem,
	Rule,
	RuleSelection,
	Selection,
} from "@zorgo/universal/interfaces";
import { SUPABASE_URL } from "@zorgo/universal/constants";
import { calculateItemPrice } from "@zorgo/universal/utils/priceUtils";
import { useCheckoutToneStyles } from "../checkout/CheckoutToneContext";
import { useCart } from "../../hooks/useCart";
import { useMenu } from "../../hooks/useMenu";

export interface CartItemCardProps {
	item: OrderItem;
	index: number;
	onEdit?: (item: OrderItem, index: number) => void;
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

export function CartItemCard({ item, index, onEdit }: CartItemCardProps) {
	const t = useCheckoutToneStyles();
	const baseTotal = calculateItemPrice(item);
	const discountAmount = item.discount_amount ?? 0;
	const effectiveTotal = baseTotal - discountAmount;
	const { updateItem, removeItem } = useCart();
	
	const { getItemImageUrl, items: menuItems } = useMenu();
	
	const menuItem = menuItems.find((m: MenuItem) =>
		m.variants.some((v) => v.item_id === item.item_id),
	);

	const imageUrl = getItemImageUrl?.(menuItem?.image_path);

	const cardRef = useRef<HTMLDivElement>(null);
	const wrapperRef = useRef<HTMLDivElement>(null);
	const startXRef = useRef(0);
	const currentXRef = useRef(0);
	const isDraggingRef = useRef(false);

	const handleRemoveWithAnimation = useCallback(() => {
		const card = cardRef.current;
		if (!card) {
			removeItem(index);
			return;
		}

		import("gsap").then(({ gsap }) => {
			gsap.to(card, {
				x: -card.offsetWidth,
				opacity: 0,
				duration: 0.25,
				ease: "power2.in",
				onComplete: () => removeItem(index),
			});
		});
	}, [removeItem, index]);

	useEffect(() => {
		const card = cardRef.current;
		if (!card) return;

		let gsapInstance: (typeof import("gsap"))["gsap"] | null = null;
		let loaded = false;

		import("gsap").then((mod) => {
			gsapInstance = mod.gsap;
			loaded = true;
		});

		const onTouchStart = (e: TouchEvent) => {
			if (!loaded) return;
			const touch = e.touches[0];
			if (!touch) return;
			startXRef.current = touch.clientX;
			currentXRef.current = 0;
			isDraggingRef.current = false;
		};

		const onTouchMove = (e: TouchEvent) => {
			if (!loaded || !gsapInstance) return;
			const touch = e.touches[0];
			if (!touch) return;
			const dx = touch.clientX - startXRef.current;
			if (dx > 0) return;
			isDraggingRef.current = true;
			currentXRef.current = dx;
			gsapInstance.set(card, { x: dx });
		};

		const onTouchEnd = () => {
			if (!isDraggingRef.current || !gsapInstance) return;
			const threshold = card.offsetWidth * 0.4;
			if (Math.abs(currentXRef.current) > threshold) {
				gsapInstance.to(card, {
					x: -card.offsetWidth,
					opacity: 0,
					duration: 0.2,
					ease: "power2.in",
					onComplete: () => removeItem(index),
				});
			} else {
				gsapInstance.to(card, {
					x: 0,
					duration: 0.3,
					ease: "power2.out",
				});
			}
			isDraggingRef.current = false;
		};

		card.addEventListener("touchstart", onTouchStart, { passive: true });
		card.addEventListener("touchmove", onTouchMove, { passive: true });
		card.addEventListener("touchend", onTouchEnd, { passive: true });

		return () => {
			card.removeEventListener("touchstart", onTouchStart);
			card.removeEventListener("touchmove", onTouchMove);
			card.removeEventListener("touchend", onTouchEnd);
		};
	}, [removeItem, index]);

	return (
		<div ref={wrapperRef} className="relative overflow-hidden rounded-xl">
			<div
				className={`absolute inset-0 flex items-center justify-end rounded-xl pr-6 ${t.itemCardRevealBg}`}>
				<Xmark
					width={28}
					height={28}
					strokeWidth={2.5}
					className="text-white"
					onClick={() => handleRemoveWithAnimation()}
				/>
			</div>

			<div ref={cardRef} className={`relative ${t.itemCard}`}>
				<div className="flex items-start gap-3">
					{imageUrl && (
						<img
							src={imageUrl}
							alt={item.name}
							className="h-16 w-16 shrink-0 rounded-lg object-cover"
						/>
					)}
					<div className="flex min-w-0 flex-1 flex-col gap-2">
						<div className="flex items-start justify-between gap-2">
							<div className="min-w-0">
								<div className={t.itemName}>{item.name}</div>
								<div className="flex items-baseline gap-1.5">
									<div className={t.itemPrice}>${(effectiveTotal / 100).toFixed(2)}</div>
									{discountAmount > 0 && (
										<div className="text-xs line-through opacity-50">
											${(baseTotal / 100).toFixed(2)}
										</div>
									)}
								</div>
							</div>
							<div className="flex shrink-0 items-center gap-2 flex-col lg:flex-row lg:gap-x-4">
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
								<div className="flex flex-row justify-end w-full gap-4">
									{onEdit && (
										<button
											type="button"
											className={t.removeBtn}
											onClick={() => onEdit(item, index)}
											aria-label="Edit item">
											<EditPencil width={20} height={20} strokeWidth={2} />
										</button>
									)}
									<button
										type="button"
										className={t.removeBtn}
										onClick={() => removeItem(index)}
										aria-label="Remove item">
										<Xmark width={22} height={22} strokeWidth={2.2} />
									</button>
								</div>
							</div>
						</div>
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

				{item.components?.filter(
					(c: OrderComponent) => c.quantity_servings === 0,
				).length ? (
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
										className="flex items-center justify-between gap-2">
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
												if (
													componentIndex === undefined ||
													componentIndex === -1
												)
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
		</div>
	);
}
