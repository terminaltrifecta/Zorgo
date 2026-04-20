"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import clsx, { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useItemCustomization } from "../../hooks/useItemCustomization";
import { useMenu } from "../../hooks/useMenu";
import type {
	MenuItem,
	ItemVariant,
	OrderItem,
	Rule,
	RuleComponent,
	RuleItem,
} from "@zorgo/universal/interfaces";
import {
	MenuStore,
	WebsiteCoreStore,
	SESSION_DATA_KEYS,
	useModalStore,
} from "@zorgo/universal/store";
import { getItemPageStyles, type ItemPageStyles } from "./itemPageStyles";

function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

type CustomizationIntent = {
	item?: OrderItem;
	cartIndex?: number;
};

function getInitialCustomizationIntent(): CustomizationIntent {
	const stack = useModalStore.getState().stack;
	const top = stack[stack.length - 1];

	if (top?.type !== "ITEM_CUSTOMIZATION") {
		return {};
	}

	const { existingItem, editIndex } = top.props as {
		existingItem?: OrderItem;
		editIndex?: number;
	};

	return {
		item: existingItem,
		cartIndex: editIndex,
	};
}

function BackChevronIcon({ className }: { className?: string }) {
	return (
		<svg
			className={className}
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
	);
}

type BackToMenuButtonProps = {
	variant: "overlay" | "inline";
	onClick: () => void;
	s: ItemPageStyles;
	className?: string;
};

function BackToMenuButton({ variant, onClick, s, className }: BackToMenuButtonProps) {
	if (variant === "overlay") {
		return (
			<button
				type="button"
				onClick={onClick}
				className={cn(s.imgBackBtn, className)}
				aria-label="Back to menu">
				<BackChevronIcon className={s.imgBackSvg} />
			</button>
		);
	}

	return (
		<button type="button" onClick={onClick} className={cn(s.backRow, className)}>
			<div className={s.backIconWrap}>
				<BackChevronIcon className={s.backSvgSmall} />
			</div>
			Back to Menu
		</button>
	);
}

type ItemDetailsProps = {
	name: string;
	priceFormatted: string | null;
	s: ItemPageStyles;
	className?: string;
};

function ItemDetails({ name, priceFormatted, s, className }: ItemDetailsProps) {
	return (
		<div className={cn(s.titleBlock, className)}>
			<h1 className={s.h1}>{name}</h1>
			{priceFormatted != null && <p className={s.price}>{priceFormatted}</p>}
		</div>
	);
}

type InstructionBoxProps = {
	label: string;
	placeholder: string;
	value: string;
	onChange: (value: string) => void;
	s: ItemPageStyles;
	className?: string;
};

function InstructionBox({
	label,
	placeholder,
	value,
	onChange,
	s,
	className,
}: InstructionBoxProps) {
	return (
		<div
			className={cn(
				"grid grid-cols-1 items-start gap-8 pb-12 pt-4 md:grid-cols-2",
				className,
			)}>
			<div className="space-y-4 text-left">
				<label className={s.labelInst}>{label}</label>
				<textarea
					placeholder={placeholder}
					value={value}
					onChange={(e) => onChange(e.target.value)}
					className={s.textarea}
				/>
			</div>
		</div>
	);
}

type AddToCartButtonProps = {
	disabled: boolean;
	onClick: () => void;
	children: React.ReactNode;
	s: ItemPageStyles;
	className?: string;
};

function AddToCartButton({
	disabled,
	onClick,
	children,
	s,
	className,
}: AddToCartButtonProps) {
	return (
		<button
			type="button"
			disabled={disabled}
			onClick={onClick}
			className={cn(disabled ? s.addOff : s.addOn, className)}>
			{children}
		</button>
	);
}

type QuantityIncreaserProps = {
	value: number;
	decrease: () => void;
	increase: () => void;
	isDark?: boolean;
	className?: string;
};

function QuantityIncreaser({
	value,
	decrease,
	increase,
	isDark = false,
	className,
}: QuantityIncreaserProps) {
	const s = getItemPageStyles(isDark);
	return (
		<div className={cn("flex w-1/4 items-center justify-center", className)}>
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
		</div>
	);
}

export type ItemCustomizationTone = "light" | "dark";

export type ItemCustomizationViewClassNames = {
	root?: string;
	main?: string;
	backButton?: string;
	itemDetails?: string;
	instructionBox?: string;
	addToCartButton?: string;
	quantityIncreaser?: string;
};

export interface ItemCustomizationViewProps {
	item?: MenuItem | null | undefined;
	itemId?: string | number;
	/** Dark diner styling (portable hex + CSS variables). Default keeps the original light UI. */
	tone?: ItemCustomizationTone;
	/** When this returns `false`, add-to-cart is aborted (no navigation). */
	beforeAddToCart?: (orderItem: OrderItem) => boolean | void;
	onBack?: () => void;
	NumberInput?: React.ComponentType<{
		value: number;
		decrease: () => void;
		increase: () => void;
	}>;
	/** Optional class overrides merged with defaults (Tailwind-friendly). */
	classNames?: ItemCustomizationViewClassNames;
}

export function ItemCustomizationView({
	item,
	itemId,
	tone = "light",
	classNames,
	beforeAddToCart,
	onBack,
}: ItemCustomizationViewProps) {
	const router = useRouter();
	const { items } = useMenu();
	const [selectedVariant, setSelectedVariant] = useState<ItemVariant | null>(
		null,
	);

	const isDark = tone === "dark";
	const s = getItemPageStyles(isDark);

	const [intent] = useState<CustomizationIntent>(getInitialCustomizationIntent);

	const resolvedItem =
		item ||
		(itemId
			? items.find((i) => i.base_item_id === Number(itemId)) ??
				MenuStore.getState().items.find((i) => i.base_item_id === Number(itemId)) ??
				null
			: null) ||
		(intent.item
			? MenuStore.getState().items.find((m) =>
					m.variants.some((v) => v.item_id === intent.item!.item_id),
				) ?? null
			: null);

	useEffect(() => {
		if (!resolvedItem) return;

		if (intent.item) {
			const matchingVariant = resolvedItem.variants.find(
				(v) => v.item_id === intent.item!.item_id,
			);
			if (matchingVariant) {
				setSelectedVariant(matchingVariant);
				return;
			}
		}

		const first = resolvedItem.variants?.[0];
		if (first) {
			setSelectedVariant(first);
		}
	}, [resolvedItem, intent.item]);

	useEffect(() => {
		if (!resolvedItem) return;
		WebsiteCoreStore.getState().mergeSessionData({
			[SESSION_DATA_KEYS.lastMenuItemId]: resolvedItem.base_item_id,
		});
	}, [resolvedItem]);

	useEffect(() => {
		if (intent.item || intent.cartIndex != null) {
			useModalStore.getState().close();
		}
	}, []);

	const {
		workingItem,
		setWorkingItem,
		handleRuleSelection,
		handleComponentSelection,
		areAllRulesValid,
		getRuleValidationMessage,
		handleSubmit: hookHandleSubmit,
		currentPrice,
		isEditMode,
	} = useItemCustomization({
		variant: selectedVariant,
		item: intent.item,
		cartIndex: intent.cartIndex,
		beforeAddToCart,
		menuItem: resolvedItem ?? undefined,
	});

	const triggerHapticFeedback = () => {
		if ("vibrate" in navigator) {
			navigator.vibrate(100);
		}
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
			router.push("/menu");
		}
	};

	const handleAddToCart = () => {
		const result = hookHandleSubmit();
		if (result) {
			triggerHapticFeedback();
			handleBack();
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

	const imageUrl =
		MenuStore.getState().getItemImageUrl(resolvedItem.image_path) ?? "";

	const priceFormatted =
		selectedVariant != null
			? `$${(currentPrice / 100).toFixed(2)}`
			: null;

	const addButtonLabel = areAllRulesValid()
		? isEditMode
			? `Update Item — $${(currentPrice / 100).toFixed(2)}`
			: `Add to Cart — $${(currentPrice / 100).toFixed(2)}`
		: "Complete Selection";

	return (
		<div className={cn(s.page, classNames?.root)}>
			{imageUrl && (
				<div className={s.photoBg}>
					<img
						src={imageUrl}
						alt={resolvedItem.name}
						className="h-full w-full object-cover"
					/>
					<BackToMenuButton
						variant="overlay"
						onClick={handleBack}
						s={s}
						className={classNames?.backButton}
					/>
				</div>
			)}

			<div className={cn(s.main, "flex flex-col", classNames?.main)}>
				{!imageUrl && (
					<BackToMenuButton
						variant="inline"
						onClick={handleBack}
						s={s}
						className={classNames?.backButton}
					/>
				)}

				<ItemDetails
					name={resolvedItem.name}
					priceFormatted={priceFormatted}
					s={s}
					className={classNames?.itemDetails}
				/>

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
											className={`flex min-h-[5rem] flex-col items-center justify-center p-3 text-center transition-colors duration-200 ${isSelected ? s.gridBtnOn : s.gridBtnOff}`}>
											<span className="font-bold text-sm md:text-base capitalize leading-tight mb-1">
												{variant.name}
											</span>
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
									(sel) => sel.rule_id === rule.rule_id,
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
														className={`flex min-h-[5rem] flex-col items-center justify-center p-3 text-center transition-colors duration-200 ${isSelected ? s.gridBtnOn : s.gridBtnOff}`}>
														<span className="font-bold text-sm md:text-base leading-tight mb-1">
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
														sel.id === ruleItem.item_id &&
														sel.type === "item",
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
														className={`flex min-h-[5rem] flex-col items-center justify-center p-3 text-center transition-colors duration-200 ${isSelected ? s.gridBtnOn : s.gridBtnOff}`}>
														<span className="font-bold text-sm md:text-base leading-tight mb-1">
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
											const defaultQuantity =
												component.servings_per_item ?? 1;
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
													className={`font-semibold transition-colors ${isSelected ? s.ingBtnOn : s.ingBtnOff}`}>
													{component.name}
												</button>
											);
										})}
									</div>
								</div>
							)}

							<InstructionBox
								label="Special Instructions"
								placeholder="e.g. Extra napkins, no cutlery, etc."
								value={workingItem.comments || ""}
								onChange={(comments) =>
									setWorkingItem({ ...workingItem, comments })
								}
								s={s}
								className={classNames?.instructionBox}
							/>
						</>
					)}
				</div>
			</div>

			{selectedVariant && (
				<div className={s.sticky}>
					<div className="mx-auto flex max-w-4xl gap-4">
						<AddToCartButton
							disabled={!areAllRulesValid()}
							onClick={handleAddToCart}
							s={s}
							className={classNames?.addToCartButton}>
							{addButtonLabel}
						</AddToCartButton>
						{workingItem && (
							<QuantityIncreaser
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
								isDark={isDark}
								className={classNames?.quantityIncreaser}
							/>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
