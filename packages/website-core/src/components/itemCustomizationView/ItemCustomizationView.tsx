"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
import { SUPABASE_URL } from "@zorgo/universal/constants";
import {
	WebsiteCoreStore,
	SESSION_DATA_KEYS,
	useModalStore,
} from "@zorgo/universal/store";

interface Popup {
	id: number;
	message: string;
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

function NumberInput({
	value,
	decrease,
	increase,
}: {
	value: number;
	decrease: () => void;
	increase: () => void;
}) {
	return (
		<div className="h-full flex items-center rounded-full border-2 border-gray-200 overflow-hidden w-full max-w-xs mx-auto">
			<button
				type="button"
				onClick={decrease}
				className="h-full flex-1 text-gray-600 hover:bg-gray-100 font-medium">
				−
			</button>
			<span className="h-full px-4 flex text-center items-center font-semibold text-gray-800">
				{value}
			</span>
			<button
				type="button"
				onClick={increase}
				className="h-full flex-1 text-gray-600 hover:bg-gray-100 font-medium">
				+
			</button>
		</div>
	);
}

interface ItemCustomizationViewProps {
	item?: MenuItem | null | undefined;
	itemId?: string | number;
	onAddToCart?: (orderItem: OrderItem) => void;
	onBack?: () => void;
	NumberInput?: React.ComponentType<{
		value: number;
		decrease: () => void;
		increase: () => void;
	}>;
}

export function ItemCustomizationView({
	item,
	itemId,
}: ItemCustomizationViewProps) {
	const router = useRouter();
	const { items } = useMenu();
	const [popups, setPopups] = useState<Popup[]>([]);
	const [selectedVariant, setSelectedVariant] = useState<ItemVariant | null>(
		null,
	);

	const resolvedItem =
		item ||
		(itemId ? items.find((i) => i.base_item_id === Number(itemId)) : null);

	const [intent] = useState<CustomizationIntent>(getInitialCustomizationIntent);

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
	}, [resolvedItem]);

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
	});

	const triggerHapticFeedback = () => {
		if ("vibrate" in navigator) {
			navigator.vibrate(100);
		}
	};

	const handleAddToCart = () => {
		const result = hookHandleSubmit();
		if (result) {
			triggerHapticFeedback();
		}
		handleBack();
	};

	const handleBack = () => {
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

	if (!resolvedItem) {
		return (
			<div className="min-h-[60vh] flex items-center justify-center bg-white px-4">
				<div className="text-center">
					<div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
						<svg
							className="w-10 h-10 text-gray-400"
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
					<h2 className="text-2xl font-black text-gray-900 mb-2">
						Item Not Found
					</h2>
					<p className="text-gray-500 mb-8 max-w-xs mx-auto">
						We couldn't find the item you're looking for. It may have been
						removed or is currently unavailable.
					</p>
					<button
						onClick={handleBack}
						className="px-8 py-3 bg-gray-900 text-white rounded-2xl font-bold uppercase tracking-widest hover:bg-black transition shadow-lg active:scale-95">
						Back to Menu
					</button>
				</div>
			</div>
		);
	}

	const imageUrl = resolvedItem.image_path
		? `${SUPABASE_URL}/storage/v1/object/public/${resolvedItem.image_path}`
		: null;

	return (
		<div className="min-h-screen bg-white pb-32">
			{/* Photo Header */}
			{imageUrl && (
				<div className="relative w-full h-64 md:h-96 bg-gray-100 overflow-hidden">
					<img
						src={imageUrl}
						alt={resolvedItem.name}
						className="w-full h-full object-cover"
					/>
					<button
						onClick={handleBack}
						className="absolute top-4 left-4 bg-white/80 backdrop-blur-sm rounded-full p-2 shadow-md hover:bg-white transition z-10">
						<svg
							className="w-6 h-6 text-gray-800"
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

			<div className="max-w-4xl mx-auto px-4 py-8">
				{!imageUrl && (
					<button
						onClick={handleBack}
						className="mb-6 flex items-center text-gray-500 hover:text-gray-900 font-bold transition group">
						<div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center mr-2 group-hover:bg-gray-200 transition">
							<svg
								className="w-5 h-5"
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

				<div className="mb-8">
					<h1 className="text-4xl font-black text-gray-900 tracking-tight">
						{resolvedItem.name}
					</h1>
					{selectedVariant && (
						<p className="text-2xl font-bold text-gray-500 mt-2">
							${(currentPrice / 100).toFixed(2)}
						</p>
					)}
				</div>

				<div className="space-y-8">
					{/* Variant Selection (rendered as a rule) */}
					{resolvedItem.variants && resolvedItem.variants.length > 1 && (
						<div className="bg-gray-50 rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm">
							<div className="flex justify-between items-center mb-6">
								<h3 className="text-xl font-black text-gray-800 uppercase tracking-tight">
									Select Type
								</h3>
								<span className="text-xs font-black text-gray-400 bg-white px-4 py-1.5 rounded-full border border-gray-200 uppercase tracking-widest">
									Required
								</span>
							</div>

							<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 md:gap-3">
								{resolvedItem.variants.map((variant) => {
									const isSelected =
										selectedVariant?.item_id === variant.item_id;

									return (
										<button
											key={variant.item_id}
											type="button"
											onClick={() => setSelectedVariant(variant)}
											className={`flex flex-col items-center justify-center text-center p-3 min-h-[5rem] rounded-2xl border-2 transition-all duration-200 ${isSelected
												? "border-gray-900 bg-gray-900 text-white shadow-xl scale-[1.02]"
												: "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:shadow-md"
												}`}>
											<span className="font-bold text-sm md:text-base capitalize leading-tight mb-1">
												{variant.name}
											</span>
											<span
												className={`text-xs ${isSelected ? "text-gray-300" : "text-gray-500"}`}>
												${(variant.price / 100).toFixed(2)}
											</span>
										</button>
									);
								})}
							</div>
						</div>
					)}

					{/* Customization Rules */}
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
									<div
										key={rule.rule_id}
										className="bg-gray-50 rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm">
										<div className="flex justify-between items-center mb-6">
											<h3 className="text-xl font-black text-gray-800 uppercase tracking-tight">
												{rule.group_name}
											</h3>
											<div className="flex flex-col items-end">
												<span className="text-xs font-black text-gray-400 bg-white px-4 py-1.5 rounded-full border border-gray-200 uppercase tracking-widest">
													{rule.max_selection === 1
														? `Pick 1`
														: `${selectedCount} / ${rule.max_selection}`}
												</span>
											</div>
										</div>

										{validationMessage && (
											<div className="flex items-center gap-2 text-red-500 mb-6 bg-red-50 p-3 rounded-xl border border-red-100">
												<svg
													className="w-5 h-5 shrink-0"
													fill="currentColor"
													viewBox="0 0 20 20">
													<path
														fillRule="evenodd"
														d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
														clipRule="evenodd"
													/>
												</svg>
												<p className="text-sm font-bold">{validationMessage}</p>
											</div>
										)}

										<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 md:gap-3">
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
														className={`flex flex-col items-center justify-center text-center p-3 min-h-[5rem] rounded-2xl border-2 transition-all duration-200 ${isSelected
															? "border-gray-900 bg-gray-900 text-white shadow-xl scale-[1.02]"
															: "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:shadow-md"
															}`}>
														<span className="font-bold text-sm md:text-base leading-tight mb-1">
															{component.name}
														</span>
														{component.upcharge_price > 0 && (
															<span
																className={`text-xs ${isSelected ? "text-gray-300" : "text-gray-500"}`}>
																+${(component.upcharge_price / 100).toFixed(2)}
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
														className={`flex flex-col items-center justify-center text-center p-3 min-h-[5rem] rounded-2xl border-2 transition-all duration-200 ${isSelected
															? "border-gray-900 bg-gray-900 text-white shadow-xl scale-[1.02]"
															: "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:shadow-md"
															}`}>
														<span className="font-bold text-sm md:text-base leading-tight mb-1">
															{ruleItem.name}
														</span>
														{ruleItem.upcharge_price > 0 && (
															<span
																className={`text-xs ${isSelected ? "text-gray-300" : "text-gray-500"}`}>
																+${(ruleItem.upcharge_price / 100).toFixed(2)}
															</span>
														)}
													</button>
												);
											})}
										</div>
									</div>
								);
							})}

							{/* Default Components */}
							{workingItem.components && workingItem.components.length > 0 && (
								<div className="bg-gray-50 rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm">
									<h3 className="text-xl font-black text-gray-800 uppercase tracking-tight mb-6">
										Included Ingredients
									</h3>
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
													className={`px-4 py-2 rounded-full border-2 font-bold text-sm transition-all ${isSelected
														? "border-green-600 bg-green-50 text-green-700 shadow-sm"
														: "border-gray-200 bg-white text-gray-300 line-through decoration-2"
														}`}>
													{component.name}
												</button>
											);
										})}
									</div>
								</div>
							)}

							<div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start pt-4 pb-12">
								<div className="space-y-4">
									<label className="text-xs font-black text-gray-400 uppercase tracking-widest ml-1">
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
										className="w-full rounded-2xl border-2 border-gray-200 p-5 text-gray-800 focus:border-gray-900 focus:ring-0 transition h-32 text-lg placeholder:text-gray-300 shadow-inner bg-gray-50/50"
									/>
								</div>
							</div>
						</>
					)}
				</div>
			</div>

			{/* Sticky Footer for Add to Cart */}
			{selectedVariant && (
				<div className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-gray-100 p-4 md:p-6 z-50">
					<div className="max-w-4xl mx-auto flex gap-4">
						<button
							type="button"
							disabled={!areAllRulesValid()}
							onClick={handleAddToCart}
							className={`flex-1 py-4 rounded-2xl font-black text-xl uppercase tracking-widest transition-all shadow-2xl ${areAllRulesValid()
								? "bg-gray-900 text-white hover:bg-black active:scale-[0.98] shadow-gray-200"
								: "bg-gray-200 text-gray-400 cursor-not-allowed shadow-none"
								}`}>
							{areAllRulesValid()
								? isEditMode
									? `Update Item — $${(currentPrice / 100).toFixed(2)}`
									: `Add to Cart — $${(currentPrice / 100).toFixed(2)}`
								: "Complete Selection"}
						</button>
						{workingItem && (
							<div className="space-y-4 w-1/4 justify-center flex ">
								<NumberInput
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

			{/* Popups */}
			<div className="fixed bottom-28 left-1/2 z-[60] w-full max-w-[320px] -translate-x-1/2 px-4 space-y-3">
				{popups.map((popup) => (
					<div
						key={popup.id}
						className="flex items-center gap-3 rounded-2xl bg-gray-900 px-5 py-4 text-white text-sm shadow-2xl animate-bounce-in border border-gray-800">
						<div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center shrink-0">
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
						<span className="font-black uppercase tracking-tight">
							{popup.message}
						</span>
					</div>
				))}
			</div>
		</div>
	);
}
