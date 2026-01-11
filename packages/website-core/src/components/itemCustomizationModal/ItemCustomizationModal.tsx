"use client";

import React, { useState, useEffect, useMemo } from "react";
import { CheckCircle } from "react-bootstrap-icons";
import { useItemCustomization } from "@zorgo-website-core";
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

// Default Modal component - try to import from Amigos as fallback
let DefaultModal: any;
let DefaultNumberInput: any;

try {
	DefaultModal = require("../../../../../apps/restaurants/amigosstreettacos/app/components/Modal").default;
	DefaultNumberInput = require("../../../../../apps/restaurants/amigosstreettacos/app/components/numberInput/numberInput").default;
} catch {
	// Fallback if imports fail
	DefaultModal = ({ open, onClose, children }: any) => (
		<div
			onClick={onClose}
			className={`fixed inset-0 flex justify-center items-center transition-colors ${
				open ? "visible bg-black/20" : "invisible"
			}`}
			style={{ zIndex: 9999 }}>
			<div
				onClick={(e: any) => e.stopPropagation()}
				className={`bg-white rounded-xl shadow p-8 transition-all ${
					open ? "scale-100 opacity-100" : "scale-125 opacity-0"
				}`}
				style={{ zIndex: 10000 }}>
				{children}
			</div>
		</div>
	);
	DefaultNumberInput = ({ value, decrease, increase }: any) => (
		<div className="flex items-center border-2 rounded-full w-full max-w-96 h-16">
			<button className="bg-white text-red-500 px-4 py-2 rounded-l-full h-full w-full" onClick={decrease}>-</button>
			<div className="text-center text-md font-bold bg-white text-black py-2 w-full h-full flex items-center justify-center">{value}</div>
			<button className="bg-white text-red-500 px-4 py-2 rounded-r-full h-full w-full" onClick={increase}>+</button>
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
		handleAddToCart: hookHandleAddToCart,
		currentPrice,
	} = useItemCustomization(
		selectedVariant,
		isOpen && selectedVariant !== null,
		onAddToCart
	);

	// Function to trigger haptic feedback
	const triggerHapticFeedback = () => {
		if ("vibrate" in navigator) {
			navigator.vibrate(100);
		}
	};

	const handleAddToCart = () => {
		const result = hookHandleAddToCart();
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
						<div className="btn btn-light w-full" onClick={() => onClose()}>
							<div className="uppercase w-full">Cancel</div>
						</div>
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
							<div className="text-sm text-gray-500">
								${(currentPrice / 100).toFixed(2)}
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
							placeholder={"Custom Instructions"}
							value={workingItem?.comments || ""}
							className="input p-2 border-2 rounded-md w-full"
							type="text"
							onChange={(event: any) => {
								if (workingItem) {
									setWorkingItem({
										...workingItem,
										comments: event.target.value,
									});
								}
							}}
						/>
					</div>
					<div className="flex gap-4 w-full">
						<div
							className={`btn w-full ${areAllRulesValid() ? "btn-danger" : "btn-secondary"}`}
							onClick={() => {
								if (areAllRulesValid()) {
									handleAddToCart();
								}
							}}>
							<div className="uppercase">
								{areAllRulesValid() ? "Add" : "Complete Selection"}
							</div>
						</div>

						<div
							className="btn btn-light w-full"
							onClick={() => {
								if (item.variants && item.variants.length > 1) {
									// Go back to variant selection
									setSelectedVariant(null);
								} else {
									onClose();
								}
							}}>
							<div className="uppercase">Cancel</div>
						</div>
					</div>
				</div>
			</Modal>

			{/* Centered Stackable Popups at the Bottom */}
			<div
				className="position-fixed bottom-0 start-50 translate-middle-x p-3"
				style={{ zIndex: 1051, maxWidth: "300px", width: "100%" }}>
				{popups.map((popup) => (
					<div
						key={popup.id}
						className="toast show mb-2"
						style={{
							backgroundColor: "#140a02",
							color: "#fff6eb",
							animation: "fade-in-out 3s",
							borderRadius: "8px",
						}}>
						<div className="toast-body d-flex align-items-center">
							<CheckCircle className="me-2" size={24} />
							{popup.message}
							<div
								className="progress ms-2"
								style={{ height: "4px", flexGrow: 1 }}>
								<div
									className="progress-bar"
									style={{ width: "100%", animation: "progress 3s linear" }}
								/>
							</div>
						</div>
					</div>
				))}
			</div>
		</>
	);
}
