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
	return (
		<div className="inline-flex items-center border-2 border-slate-200 rounded-full h-10">
			<button
				type="button"
				className="bg-white text-red-600 hover:text-black px-3 py-1.5 rounded-l-full h-full"
				onClick={onDecrease}
				aria-label="Decrease quantity">
				−
			</button>
			<div className="text-center text-sm font-bold bg-white text-black px-2 flex items-center justify-center shrink-0">
				{value}
			</div>
			<button
				type="button"
				className="bg-white text-red-600 hover:text-black px-3 py-1.5 rounded-r-full h-full"
				onClick={onIncrease}
				aria-label="Increase quantity">
				+
			</button>
		</div>
	);
}

export function CartItemCard({ item, index, onEdit }: CartItemCardProps) {
	const total = calculateItemPrice(item);
	const { updateItem, removeItem } = useCart();
	const { items: menuItems } = useMenu();
	const menuItem = menuItems.find((m: MenuItem) =>
		m.variants.some((v) => v.item_id === item.item_id),
	);

	const imageUrl = menuItem?.image_path
		? `${SUPABASE_URL}/storage/v1/object/public/${menuItem.image_path}`
		: null;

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
			startXRef.current = e.touches[0].clientX;
			currentXRef.current = 0;
			isDraggingRef.current = false;
		};

		const onTouchMove = (e: TouchEvent) => {
			if (!loaded || !gsapInstance) return;
			const dx = e.touches[0].clientX - startXRef.current;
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
			<div className="absolute inset-0 bg-red-500 flex items-center justify-end pr-6 rounded-xl">
				<Xmark
					width={28}
					height={28}
					strokeWidth={2.5}
					className="text-white"
				/>
			</div>

			<div
				ref={cardRef}
				className="relative bg-white border border-slate-200 rounded-xl px-4 py-4 space-y-3 shadow-sm">
				<div className="flex items-start gap-3">
					{imageUrl && (
						<img
							src={imageUrl}
							alt={item.name}
							className="w-16 h-16 rounded-lg object-cover shrink-0"
						/>
					)}
					<div className="flex flex-col min-w-0 flex-1 gap-2">
						<div className="flex justify-between items-start gap-2">
							<div className="min-w-0">
								<div className="text-lg font-semibold text-slate-900 leading-snug">
									{item.name}
								</div>
								<div className="text-slate-700 tabular-nums font-medium">
									${(total / 100).toFixed(2)}
								</div>
							</div>
							<div className="flex items-center gap-1 shrink-0">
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
								{onEdit && (
									<button
										type="button"
										className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900"
										onClick={() => onEdit(item, index)}
										aria-label="Edit item">
										<EditPencil width={20} height={20} strokeWidth={2} />
									</button>
								)}
								<button
									type="button"
									className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900"
									onClick={() => removeItem(index)}
									aria-label="Remove item">
									<Xmark width={22} height={22} strokeWidth={2.2} />
								</button>
							</div>
						</div>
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
											className="flex flex-wrap items-baseline gap-x-2 text-sm text-slate-700">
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

				{item.components?.filter(
					(c: OrderComponent) => c.quantity_servings === 0,
				).length ? (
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
										className="flex items-center justify-between gap-2">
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
					<div className="border-t border-slate-100 pt-3 text-sm text-slate-600 italic leading-snug">
						<span className="not-italic font-medium text-slate-700">
							Instructions:{" "}
						</span>
						{item.comments}
					</div>
				)}
			</div>
		</div>
	);
}
