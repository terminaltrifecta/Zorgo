"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useItemCustomization } from "../../hooks/useItemCustomization";
import { useMenu } from "../../hooks/useMenu";
import { useCart } from "../../hooks/useCart";
import type {
	MenuItem,
	ItemVariant,
	OrderItem,
	Rule,
	RuleComponent,
	RuleItem,
} from "@zorgo/universal/interfaces";
import { SUPABASE_URL } from "@zorgo/universal/constants";
import {
	WebsiteCoreStore,
	SESSION_DATA_KEYS,
} from "@zorgo/universal/store";
import { getItemPageStyles, type ItemPageStyles } from "./itemPageStyles";

interface Popup {
	id: number;
	message: string;
}

function NumberInput({
	value,
	decrease,
	increase,
	isDark = false,
}: {
	value: number;
	decrease: () => void;
	increase: () => void;
	isDark?: boolean;
}) {
	const s = getItemPageStyles(isDark);
	return (
		<div
			className={`flex h-full w-full max-w-xs items-center overflow-hidden rounded-full ${s.numWrap}`}>
			<button
				type="button"
				onClick={decrease}
				className={`h-full flex-1 ${s.numBtn}`}>
				−
			</button>
			<span className={`h-full ${s.numVal}`}>{value}</span>
			<button
				type="button"
				onClick={increase}
				className={`h-full flex-1 ${s.numBtn}`}>
				+
			</button>
		</div>
	);
}

export type ItemCustomizationTone = "light" | "dark";

export type ItemCustomizationViewClassNames = Partial<ItemPageStyles> & {
	image?: string;
	stickyInner?: string;
};

interface ItemCustomizationViewProps {
	item?: MenuItem | null | undefined;
	itemId?: string | number;
	/** Dark diner styling (portable hex + CSS variables). Default keeps the original light UI. */
	tone?: ItemCustomizationTone;
	onAddToCart?: (orderItem: OrderItem) => void;
	onBack?: () => void;
	fallbackHref?: string;
	classNames?: ItemCustomizationViewClassNames;
	imageClassName?: string;
	stickyInnerClassName?: string;
	addToCartLabel?: (price: number, isValid: boolean) => string;
	NumberInput?: React.ComponentType<{
		value: number;
		decrease: () => void;
		increase: () => void;
		isDark?: boolean;
	}>;
}

function mergeClassNames(base: string, override?: string) {
	return override ? `${base} ${override}` : base;
}

function mergeItemPageStyles(
	base: ItemPageStyles,
	overrides?: ItemCustomizationViewClassNames,
): ItemPageStyles {
	if (!overrides) return base;

	return Object.fromEntries(
		Object.entries(base).map(([key, value]) => [
			key,
			mergeClassNames(value, overrides[key as keyof ItemPageStyles]),
		]),
	) as ItemPageStyles;
}

export function ItemCustomizationView({
	item,
	itemId,
	tone = "light",
	onBack,
	fallbackHref = "/menu",
	classNames,
	imageClassName,
	stickyInnerClassName,
	addToCartLabel,
	NumberInput: NumberInputComponent = NumberInput,
}: ItemCustomizationViewProps) {
	const router = useRouter();
	const { items } = useMenu();
	const { addItem } = useCart();
	const [popups, setPopups] = useState<Popup[]>([]);
	const [selectedVariant, setSelectedVariant] = useState<ItemVariant | null>(
		null,
	);

	const isDark = tone === "dark";
	const s = mergeItemPageStyles(getItemPageStyles(isDark), classNames);

	const resolvedItem =
		item ||
		(itemId ? items.find((i) => i.base_item_id === Number(itemId)) : null);
	const addOrderItem = onAddToCart ?? addItem;

	useEffect(() => {
		const first = resolvedItem?.variants?.[0];
		if (first) {
			setSelectedVariant(first);
		}
	}, [resolvedItem]);

	useEffect(() => {
		if (!resolvedItem) return;
		WebsiteCoreStore.getState().mergeSessionData({
			[SESSION_DATA_KEYS.lastMenuItemId]: resolvedItem.base_item_id,
		});
	}, [resolvedItem]);

	const {
		workingItem,
		setWorkingItem,
		handleRuleSelection,
		handleComponentSelection,
		areAllRulesValid,
		getRuleValidationMessage,
		handleAddToCart: hookHandleAddToCart,
		currentPrice,
	} = useItemCustomization(
		selectedVariant,
		selectedVariant !== null,
		addOrderItem,
	);

	const triggerHapticFeedback = () => {
		if ("vibrate" in navigator) {
			navigator.vibrate(100);
		}
	};

	const handleAddToCart = () => {
		const result = hookHandleAddToCart();
		if (result) {
			triggerHapticFeedback();
		}
		handleBack();
	};

	const handleBack = () => {
		if (onBack) {
			onBack();
			return;
		}
		if (typeof document !== "undefined") {
			document.documentElement.style.scrollBehavior = "auto";
			document.body.style.scrollBehavior = "auto";
		}
		if (typeof window !== "undefined" && window.history.length > 1) {
			router.back();
		} else {
			router.push(fallbackHref);
		}
	};

	if (!resolvedItem) {
		return (
			<div className={s.notFoundOuter}>
				<div className={s.notFoundInner}>
					<div className={s.notFoundIconWrap}>
						<svg
							className={s.notFoundIconSvg}
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24">
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth={2}
								d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
							/>
						</svg>
					</div>
					<h2 className={s.notFoundH2}>Item Not Found</h2>
					<p className={s.notFoundP}>
						We couldn&apos;t find the item you&apos;re looking for. It may have
						been removed or is currently unavailable.
					</p>
					<button
						type="button"
						onClick={handleBack}
						className={s.notFoundBtn}>
						Back to Menu
					</button>
				</div>
			</div>
		);
	}

	const imageUrl = resolvedItem.image_path
		? `${SUPABASE_URL}/storage/v1/object/public/${resolvedItem.image_path}`
		: null;

	const gridBtnBase =
		"flex min-h-[5rem] flex-col items-center justify-center rounded-2xl border-2 p-3 text-center transition-all duration-200";

	return (
		<div className={s.page}>
			{imageUrl && (
				<div className={s.photoBg}>
					<img
						src={imageUrl}
						alt={resolvedItem.name}
						className={mergeClassNames(
							"h-full w-full object-cover",
							imageClassName ?? classNames?.image,
						)}
					/>
					<button
						type="button"
						onClick={handleBack}
						className={s.imgBackBtn}>
						<svg
							className={s.imgBackSvg}
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24">
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth={2}
								d="M15 19l-7-7 7-7"
							/>
						</svg>
					</button>
				</div>
			)}

			<div className={s.main}>
				{!imageUrl && (
					<button
						type="button"
						onClick={handleBack}
						className={s.backRow}>
						<div className={s.backIconWrap}>
							<svg
								className={s.backSvgSmall}
								fill="none"
								stroke="currentColor"
								viewBox="0 0 24 24">
								<path
									strokeLinecap="round"
									strokeLinejoin="round"
									strokeWidth={2}
									d="M15 19l-7-7 7-7"
								/>
							</svg>
						</div>
						Back to Menu
					</button>
				)}

				<div className={s.titleBlock}>
					<h1 className={s.h1}>{resolvedItem.name}</h1>
					{selectedVariant && (
						<p className={s.price}>${(currentPrice / 100).toFixed(2)}</p>
					)}
				</div>

				<div className="space-y-8 text-left">
					{resolvedItem.variants && resolvedItem.variants.length > 1 && (
						<div className={s.panel}>
							<div className={s.ruleHeader}>
								<h3 className={s.ruleH3}>Select Type</h3>
								<span className={s.chip}>Required</span>
							</div>

							<div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 md:gap-3">
								{resolvedItem.variants.map((variant) => {
									const isSelected =
										selectedVariant?.item_id === variant.item_id;

									return (
										<button
											key={variant.item_id}
											type="button"
											onClick={() => setSelectedVariant(variant)}
											className={`${gridBtnBase} ${isSelected ? s.gridBtnOn : s.gridBtnOff}`}>
											<span className={s.gridName}>{variant.name}</span>
											<span
												className={
													isSelected ? s.gridSubOn : s.gridSubOff
												}>
												${(variant.price / 100).toFixed(2)}
											</span>
										</button>
									);
								})}
							</div>
						</div>
					)}

					{selectedVariant && workingItem && (
						<>
							{(selectedVariant.rules || []).map((rule: Rule) => {
								const ruleSelection = workingItem?.selections?.find(
									(s) => s.rule_id === rule.rule_id,
								);
								const selectedCount =
									ruleSelection?.selections.reduce(
										(acc, sel) => acc + sel.quantity,
										0,
									) || 0;

								const validationMessage = getRuleValidationMessage(rule);

								return (
									<div key={rule.rule_id} className={s.panel}>
										<div className={s.ruleHeader}>
											<h3 className={s.ruleH3}>{rule.group_name}</h3>
											<span className={s.chip}>
												{rule.max_selection === 1
													? `Pick 1`
													: `${selectedCount} / ${rule.max_selection}`}
											</span>
										</div>

										{validationMessage && (
											<div className={s.valBox}>
												<svg
													className="h-5 w-5 shrink-0"
													fill="currentColor"
													viewBox="0 0 20 20">
													<path
														fillRule="evenodd"
														d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
														clipRule="evenodd"
													/>
												</svg>
												<p className={s.valText}>{validationMessage}</p>
											</div>
										)}

										<div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 md:gap-3">
											{rule.components?.map((component: RuleComponent) => {
												const isSelected = ruleSelection?.selections.some(
													(sel) =>
														sel.id === component.component_id &&
														sel.type === "component",
												);

												return (
													<button
														key={component.component_id}
														type="button"
														onClick={() =>
															handleRuleSelection(rule.rule_id!, component)
														}
														className={`${gridBtnBase} ${isSelected ? s.gridBtnOn : s.gridBtnOff}`}>
														<span className={s.gridName}>
															{component.name}
														</span>
														{component.upcharge_price > 0 && (
															<span
																className={
																	isSelected ? s.gridSubOn : s.gridSubOff
																}>
																+$
																{(component.upcharge_price / 100).toFixed(2)}
															</span>
														)}
													</button>
												);
											})}

											{rule.items?.map((ruleItem: RuleItem) => {
												const isSelected = ruleSelection?.selections.some(
													(sel) =>
														sel.id === ruleItem.item_id && sel.type === "item",
												);

												return (
													<button
														key={ruleItem.item_id}
														type="button"
														onClick={() =>
															handleRuleSelection(
																rule.rule_id!,
																undefined,
																ruleItem,
															)
														}
														className={`${gridBtnBase} ${isSelected ? s.gridBtnOn : s.gridBtnOff}`}>
														<span className={s.gridName}>
															{ruleItem.name}
														</span>
														{ruleItem.upcharge_price > 0 && (
															<span
																className={
																	isSelected ? s.gridSubOn : s.gridSubOff
																}>
																+$
																{(ruleItem.upcharge_price / 100).toFixed(2)}
															</span>
														)}
													</button>
												);
											})}
										</div>
									</div>
								);
							})}

							{workingItem.components && workingItem.components.length > 0 && (
								<div className={s.panel}>
									<h3 className={s.ingH3}>Included Ingredients</h3>
									<div className="flex flex-wrap gap-3">
										{workingItem.components.map((component, index) => {
											const defaultQuantity = component.servings_per_item ?? 1;
											const currentQuantity =
												component.quantity_servings ?? defaultQuantity;
											const isSelected = currentQuantity > 0;

											return (
												<button
													key={index}
													type="button"
													onClick={() =>
														handleComponentSelection(
															index,
															isSelected ? 0 : defaultQuantity,
														)
													}
													className={
														isSelected ? s.ingBtnOn : s.ingBtnOff
													}>
													{component.name}
												</button>
											);
										})}
									</div>
								</div>
							)}

							<div className="grid grid-cols-1 items-start gap-8 pb-12 pt-4 md:grid-cols-2">
								<div className="space-y-4 text-left">
									<label className={s.labelInst}>
										Special Instructions
									</label>
									<textarea
										placeholder="e.g. Extra napkins, no cutlery, etc."
										value={workingItem.comments || ""}
										onChange={(e) =>
											setWorkingItem({
												...workingItem,
												comments: e.target.value,
											})
										}
										className={s.textarea}
									/>
								</div>
							</div>
						</>
					)}
				</div>
			</div>

			{selectedVariant && (
				<div className={s.sticky}>
					<div
						className={mergeClassNames(
							"mx-auto flex max-w-4xl gap-4",
							mergeClassNames(classNames?.stickyInner ?? "", stickyInnerClassName),
						)}>
						<button
							type="button"
							disabled={!areAllRulesValid()}
							onClick={handleAddToCart}
							className={
								areAllRulesValid() ? s.addOn : s.addOff
							}>
							{addToCartLabel
								? addToCartLabel(currentPrice, areAllRulesValid())
								: areAllRulesValid()
									? `Add to Cart — $${(currentPrice / 100).toFixed(2)}`
									: "Complete Selection"}
						</button>
						{workingItem && (
							<div className="flex w-1/4 items-center justify-center">
								<NumberInputComponent
									isDark={isDark}
									value={workingItem.quantity}
									increase={() =>
										setWorkingItem({
											...workingItem,
											quantity: workingItem.quantity + 1,
										})
									}
									decrease={() =>
										workingItem.quantity > 1 &&
										setWorkingItem({
											...workingItem,
											quantity: workingItem.quantity - 1,
										})
									}
								/>
							</div>
						)}
					</div>
				</div>
			)}

			<div className="fixed bottom-28 left-1/2 z-[60] w-full max-w-[320px] -translate-x-1/2 space-y-3 px-4">
				{popups.map((popup) => (
					<div key={popup.id} className={s.popRow}>
						<div className={s.popIcon}>
							<svg
								className="h-4 w-4 text-white"
								fill="currentColor"
								viewBox="0 0 20 20">
								<path
									fillRule="evenodd"
									d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
									clipRule="evenodd"
								/>
							</svg>
						</div>
						<span className={s.popMsg}>{popup.message}</span>
					</div>
				))}
			</div>
		</div>
	);
}
