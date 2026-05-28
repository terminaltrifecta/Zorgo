"use client";

import React, { useState, useEffect } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { Fragment } from "react";
import { useItemCustomization } from "../../hooks/useItemCustomization";
import { getDefaultVariant } from "../../utils/menuUtils";
import { VariantSelector } from "./VariantSelector";
import type {
	MenuItem,
	ItemVariant,
	OrderItem,
	Rule,
	RuleComponent,
	RuleItem,
} from "@zorgo/universal/interfaces";

interface Popup {
	id: number;
	message: string;
}

function DefaultModal({
	open,
	onClose,
	children,
}: {
	open: boolean;
	onClose: () => void;
	children: React.ReactNode;
}) {
	return (
		<Transition show={open} as={Fragment}>
			<Dialog onClose={onClose} className="relative z-[9999]">
				<Transition.Child
					as={Fragment}
					enter="ease-out duration-200"
					enterFrom="opacity-0"
					enterTo="opacity-100"
					leave="ease-in duration-150"
					leaveFrom="opacity-100"
					leaveTo="opacity-0"
				>
					<div className="fixed inset-0 bg-black/30" aria-hidden="true" />
				</Transition.Child>
				<div className="fixed inset-0 flex items-center justify-center p-4">
					<Transition.Child
						as={Fragment}
						enter="ease-out duration-200"
						enterFrom="opacity-0 scale-95"
						enterTo="opacity-100 scale-100"
						leave="ease-in duration-150"
						leaveFrom="opacity-100 scale-100"
						leaveTo="opacity-0 scale-95"
					>
						<Dialog.Panel className="mx-auto w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
							{children}
						</Dialog.Panel>
					</Transition.Child>
				</div>
			</Dialog>
		</Transition>
	);
}

function DefaultNumberInput({
	value,
	decrease,
	increase,
}: {
	value: number;
	decrease: () => void;
	increase: () => void;
}) {
	return (
		<div className="flex items-center rounded-full border-2 border-gray-200 overflow-hidden w-full max-w-xs">
			<button
				type="button"
				onClick={decrease}
				className="flex-1 py-3 text-gray-600 hover:bg-gray-100 font-medium"
			>
				−
			</button>
			<span className="flex-1 text-center py-3 font-semibold text-gray-800">
				{value}
			</span>
			<button
				type="button"
				onClick={increase}
				className="flex-1 py-3 text-gray-600 hover:bg-gray-100 font-medium"
			>
				+
			</button>
		</div>
	);
}

interface ItemCustomizationModalProps {
	item: MenuItem | null;
	isOpen: boolean;
	onClose: () => void;
	onAddToCart: (orderItem: OrderItem) => void;
	Modal?: React.ComponentType<{ open: boolean; onClose: () => void; children: React.ReactNode }>;
	NumberInput?: React.ComponentType<{ value: number; decrease: () => void; increase: () => void }>;
}

export function ItemCustomizationModal({
	item,
	isOpen,
	onClose,
	onAddToCart,
	Modal = DefaultModal,
	NumberInput = DefaultNumberInput,
}: ItemCustomizationModalProps) {
	const [popups, setPopups] = useState<Popup[]>([]);
	const [selectedVariant, setSelectedVariant] = useState<ItemVariant | null>(
		null
	);

	// Auto-select variant if only one exists, or reset when item changes
	useEffect(() => {
		if (item && isOpen) {
			if (item.variants && item.variants.length === 1) {
				setSelectedVariant(item.variants[0] || null);
			} else {
				setSelectedVariant(null);
			}
		} else {
			setSelectedVariant(null);
		}
	}, [item, isOpen]);

	const {
		workingItem,
		setWorkingItem,
		handleRuleSelection,
		handleComponentSelection,
		areAllRulesValid,
		getRuleValidationMessage,
		handleSubmit: hookHandleSubmit,
		currentPrice,
		discountedCurrentPrice,
	} = useItemCustomization({
		variant: isOpen && selectedVariant !== null ? selectedVariant : null,
		menuItem: item,
		onSubmit: onAddToCart,
		menuItem: isOpen ? item : undefined,
	});

	// Function to trigger haptic feedback
	const triggerHapticFeedback = () => {
		if ("vibrate" in navigator) {
			navigator.vibrate(100);
		}
	};

	const handleAddToCart = () => {
		const result = hookHandleSubmit();
		if (result) {
			onClose();
			const newPopup: Popup = {
				id: Date.now(),
				message: `${result.name} added to cart!`,
			};
			setPopups((prevPopups) => [...prevPopups, newPopup]);
			triggerHapticFeedback();
			setTimeout(() => {
				setPopups((prevPopups) =>
					prevPopups.filter((popup) => popup.id !== newPopup.id)
				);
			}, 3000);
		}
	};

	// Disable background scrolling when modal is open
	useEffect(() => {
		if (isOpen) {
			document.body.style.overflow = "hidden";
		} else {
			document.body.style.overflow = "auto";
		}
		return () => {
			document.body.style.overflow = "auto";
		};
	}, [isOpen]);

	// Show variant selection if item has multiple variants and none selected
	const showVariantSelection =
		item &&
		isOpen &&
		item.variants &&
		item.variants.length > 1 &&
		!selectedVariant;

	if (!item || !isOpen) return null;

	// Show variant selector if needed
	if (showVariantSelection) {
		return (
			<Modal open={isOpen} onClose={onClose}>
				<div className="text-center flex flex-col items-center w-[75vw] sm:w-[50vw] lg:w-96 max-w-5xl">
					<VariantSelector
						variants={item.variants}
						onSelect={setSelectedVariant}
						itemName={item.name}
					/>
					<div className="flex gap-4 w-full mt-6">
						<button
							type="button"
							onClick={() => onClose()}
							className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2 text-gray-700 hover:bg-gray-50"
						>
							Cancel
						</button>
					</div>
				</div>
			</Modal>
		);
	}

	// Show customization if variant is selected
	if (!selectedVariant || !workingItem) return null;

	return (
		<>
			<Modal open={isOpen} onClose={onClose}>
				<div className="text-center flex flex-col items-center w-[75vw] sm:w-[50vw] lg:w-96 max-w-5xl">
					<div className="my-4 space-y-2 w-full">
						<div className="">
							<div className="text-lg font-black text-gray-800">
								{workingItem.name}
							</div>
							<div className="text-sm text-gray-500 flex items-baseline gap-1.5">
								{discountedCurrentPrice !== undefined ? (
									<>
										<span>${(discountedCurrentPrice / 100).toFixed(2)}</span>
										<span className="line-through opacity-50">${(currentPrice / 100).toFixed(2)}</span>
									</>
								) : (
									`$${(currentPrice / 100).toFixed(2)}`
								)}
							</div>
						</div>

						<div className="space-y-4 max-h-64 overflow-y-auto">
							{(selectedVariant.rules || []).map((rule: Rule) => {
								const ruleSelection = workingItem?.selections?.find(
									(s) => s.rule_id === rule.rule_id
								);
								const selectedCount =
									ruleSelection?.selections.reduce(
										(acc, sel) => acc + sel.quantity,
										0
									) || 0;

								return (
									<div key={rule.rule_id} className="space-y-2">
										{/* Rule Group Header */}
										<div className="text-sm font-semibold text-gray-700 border-b border-gray-200 pb-1">
											{rule.group_name}
											<span className="text-xs text-gray-500 ml-2">
												{rule.max_selection === 1
													? `(Choose 1)`
													: `(${selectedCount}/${rule.max_selection})`}
											</span>
										</div>

										{/* Validation Message */}
										{getRuleValidationMessage(rule) && (
											<div className="text-xs text-red-500">
												{getRuleValidationMessage(rule)}
											</div>
										)}

										{/* Components for this rule */}
										<div className="space-y-1">
											{!rule.components || rule.components.length === 0 ? (
												<div className="text-xs text-gray-500"></div>
											) : (
												rule.components.map((component: RuleComponent) => {
													const isSelected = ruleSelection?.selections.some(
														(sel) =>
															sel.id === component.component_id &&
															sel.type === "component"
													);

													return (
														<div
															key={component.component_id}
															className="flex space-x-2 cursor-pointer"
															onClick={() => {
																if (rule.rule_id) {
																	handleRuleSelection(
																		rule.rule_id,
																		component,
																		undefined
																	);
																}
															}}>
															<input
																type="checkbox"
																checked={isSelected || false}
																readOnly
															/>
															<div className="text-gray-500">
																{component.name}
															</div>
															<div>
																${(component.upcharge_price / 100).toFixed(2)}
															</div>
														</div>
													);
												})
											)}

											{!rule.items || rule.items.length === 0 ? (
												<div className="text-xs text-gray-500"></div>
											) : (
												rule.items.map((ruleItem: RuleItem) => {
													const isSelected = ruleSelection?.selections.some(
														(sel) =>
															sel.id === ruleItem.item_id && sel.type === "item"
													);

													return (
														<div
															key={ruleItem.item_id}
															className="flex space-x-2 cursor-pointer"
															onClick={() => {
																if (rule.rule_id) {
																	handleRuleSelection(
																		rule.rule_id,
																		undefined,
																		ruleItem
																	);
																}
															}}>
															<input
																type="checkbox"
																checked={isSelected || false}
																readOnly
															/>
															<div className="text-gray-500">
																{ruleItem.name}
															</div>
															<div>
																${(ruleItem.upcharge_price / 100).toFixed(2)}
															</div>
														</div>
													);
												})
											)}
										</div>
									</div>
								);
							})}

							{/* Default components (tap to toggle) */}
							<div className="space-y-2">
								<div className="text-sm font-semibold text-gray-700 border-b border-gray-200 pb-1">
									Default Components
								</div>

								<div className="space-y-1">
									{(workingItem?.components || []).map(
										(component, index: number) => {
											const defaultQuantity = component.servings_per_item ?? 1;
											const currentQuantity =
												component.quantity_servings ?? defaultQuantity;
											const isSelected = currentQuantity > 0;
											const displayPrice =
												component.upcharge ?? component.price_per_serving ?? 0;

											return (
												<div
													key={index}
													className="flex space-x-2 cursor-pointer"
													onClick={() =>
														handleComponentSelection(
															index,
															isSelected ? 0 : defaultQuantity
														)
													}>
													<input
														type="checkbox"
														checked={isSelected}
														readOnly
													/>
													<div className="text-gray-500">{component.name}</div>
												</div>
											);
										}
									)}
								</div>
							</div>
						</div>

						<NumberInput
							value={workingItem?.quantity || 1}
							increase={() => {
								if (workingItem) {
									setWorkingItem({
										...workingItem,
										quantity: workingItem.quantity + 1,
									});
								}
							}}
							decrease={() => {
								if (workingItem && workingItem.quantity > 1) {
									setWorkingItem({
										...workingItem,
										quantity: workingItem.quantity - 1,
									});
								}
							}}
						/>
						<input
							placeholder="Custom Instructions"
							value={workingItem?.comments || ""}
							className="w-full rounded-md border-2 border-gray-200 p-2 text-gray-800"
							type="text"
							onChange={(e) => {
								if (workingItem) {
									setWorkingItem({
										...workingItem,
										comments: e.target.value,
									});
								}
							}}
						/>
					</div>
					<div className="flex gap-4 w-full">
						<button
							type="button"
							onClick={() => areAllRulesValid() && handleAddToCart()}
							className={`w-full rounded-lg px-4 py-2 font-medium uppercase ${
								areAllRulesValid()
									? "bg-gray-900 text-white hover:bg-gray-800"
									: "bg-gray-200 text-gray-500 cursor-not-allowed"
							}`}
						>
							{areAllRulesValid() ? "Add" : "Complete Selection"}
						</button>

						<button
							type="button"
							onClick={() => {
								if (item.variants && item.variants.length > 1) {
									setSelectedVariant(null);
								} else {
									onClose();
								}
							}}
							className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2 font-medium uppercase text-gray-700 hover:bg-gray-50"
						>
							Cancel
						</button>
					</div>
				</div>
			</Modal>

			{/* Centered Stackable Popups at the Bottom */}
			<div className="fixed bottom-4 left-1/2 z-[1051] w-full max-w-[300px] -translate-x-1/2 p-3">
				{popups.map((popup) => (
					<div
						key={popup.id}
						className="mb-2 flex items-center gap-2 rounded-lg bg-gray-900 px-3 py-2 text-white text-sm"
					>
						<svg className="h-5 w-5 shrink-0 text-green-400" fill="currentColor" viewBox="0 0 20 20">
							<path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
						</svg>
						{popup.message}
					</div>
				))}
			</div>
		</>
	);
}
