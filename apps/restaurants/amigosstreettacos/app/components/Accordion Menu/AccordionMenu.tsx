"use client";

import React, { use, useEffect, useState, useMemo } from "react";
import { Accordion, ListGroup } from "react-bootstrap";
import { CheckCircle } from "react-bootstrap-icons";
import { PlusCircle } from "iconoir-react";
import "../Accordion Menu/AccordionMenu.css";
import Modal from "../Modal";
import NumberInput from "../numberInput/numberInput";
import {
	MenuItem,
	Category,
	useGetMenu,
	useGetCategoryData,
	OrderItem,
	OrderComponent,
	RuleSelection,
	Selection,
	RuleComponent,
	Rule,
	CartStore,
  calculateItemPrice,
} from "@zorgo/shared";

interface Popup {
	id: number;
	message: string;
}

export default function AccordionMenuOrder() {
	// Zustand state
	const menu: MenuItem[] = useGetMenu();
	const categories: Category[] = useGetCategoryData();
	const addItem = CartStore((state) => state.addItem);

	// Popular items - empty for now (can be calculated from menu if needed)
	const popularItems: MenuItem[] = [];

	// Working item state for modal
	const [menuItem, setMenuItem] = useState<MenuItem | null>(null);
	const [workingItem, setWorkingItem] = useState<OrderItem | null>(null);
	const [open, setOpen] = useState(false);
	const [popups, setPopups] = useState<Popup[]>([]);

	// Function to trigger haptic feedback
	const triggerHapticFeedback = () => {
		if ("vibrate" in navigator) {
			navigator.vibrate(100); // Vibrate for 100ms
		}
	};

	function openModifications(item: MenuItem) {
		setMenuItem(item);

		// Initialize workingItem similar to itemCustomization.tsx
		const initialWorkingItem: OrderItem = {
			item_id: item.item_id,
			name: item.name,
			quantity: 1,
			price: item.price,
			components: item.components.map((component) => ({
				...component,
				quantity_servings: component.servings_per_item, // default value
			})) as OrderComponent[],
			selections: [],
			comments: "",
		};

		setWorkingItem(initialWorkingItem);
		setOpen(true);
	}

	function handleAddToCart() {
		if (!workingItem) return;

		// Add workingItem directly to cart using Zustand
		addItem(workingItem);
		setOpen(false);

		const newPopup: Popup = {
			id: Date.now(),
			message: `${workingItem.name} added to cart!`,
		};

		setPopups((prevPopups) => [...prevPopups, newPopup]);

		// Trigger haptic feedback
		triggerHapticFeedback();

		setTimeout(() => {
			setPopups((prevPopups) =>
				prevPopups.filter((popup) => popup.id !== newPopup.id)
			);
		}, 3000);
	}

	const handleComponentChange = (ruleId: number, component: RuleComponent) => {
		if (!workingItem || !menuItem) return;

		// Find the rule to check max_selection
		const rule = menuItem.rules.find((r) => r.rule_id === ruleId);
		if (!rule) return;

		// Check if a RuleSelection already exists for this rule_id
		const existingRuleSelection = workingItem.selections?.find(
			(s) => s.rule_id === ruleId
		);

		// Check if component is already selected
		const existingSelection = existingRuleSelection?.selections.find(
			(s) => s.id === component.component_id && s.type === "component"
		);

		if (existingSelection) {
			// Remove component - filter it out
			setWorkingItem({
				...workingItem,
				selections: workingItem.selections?.map((s) =>
					s.rule_id === ruleId
						? {
								...s,
								selections: s.selections.filter(
									(sel) => sel.id !== component.component_id
								),
							}
						: s
				),
			});
		} else {
			// Check if adding would exceed max selection
			const currentSelectionsCount =
				existingRuleSelection?.selections.reduce(
					(acc, sel) => acc + sel.quantity,
					0
				) || 0;

			if (currentSelectionsCount >= rule.max_selection) {
				// If max is 1, replace the current selection
				if (rule.max_selection === 1) {
					setWorkingItem({
						...workingItem,
						selections: existingRuleSelection
							? workingItem.selections?.map((s) =>
									s.rule_id === ruleId
										? {
												...s,
												selections: [
													{
														id: component.component_id,
														quantity: 1,
														type: "component" as const,
														upcharge: component.upcharge_price,
														name: component.name,
													},
												],
											}
										: s
								)
							: [
									...(workingItem.selections || []),
									{
										rule_id: ruleId,
										selections: [
											{
												id: component.component_id,
												quantity: 1,
												type: "component" as const,
												upcharge: component.upcharge_price,
												name: component.name,
											},
										],
									},
								],
					});
				}
				// If max > 1 and reached, don't add
				return;
			} else {
				// Add component normally
				setWorkingItem({
					...workingItem,
					selections: existingRuleSelection
						? // Add to existing RuleSelection's selections array
							workingItem.selections?.map((s) =>
								s.rule_id === ruleId
									? {
											...s,
											selections: [
												...s.selections,
												{
													id: component.component_id,
													quantity: 1,
													type: "component" as const,
													upcharge: component.upcharge_price,
													name: component.name,
												},
											],
										}
									: s
							)
						: // Create new RuleSelection
							[
								...(workingItem.selections || []),
								{
									rule_id: ruleId,
									selections: [
										{
											id: component.component_id,
											quantity: 1,
											type: "component" as const,
											upcharge: component.upcharge_price,
											name: component.name,
										},
									],
								},
							],
				});
			}
		}
	};

	// Check if all rules are valid (meet min selection requirements)
	const areAllRulesValid = () => {
		if (!workingItem || !menuItem) return false;

		return menuItem.rules.every((rule) => {
			const ruleSelection = workingItem.selections?.find(
				(s) => s.rule_id === rule.rule_id
			);
			const totalQuantity =
				ruleSelection?.selections.reduce(
					(acc, selection) => acc + selection.quantity,
					0
				) || 0;
			return rule.min_selection === 0 || totalQuantity >= rule.min_selection;
		});
	};

	// Get validation message for a rule
	const getRuleValidationMessage = (rule: Rule) => {
		if (!workingItem) return null;

		const ruleSelection = workingItem.selections?.find(
			(s) => s.rule_id === rule.rule_id
		);
		const totalQuantity =
			ruleSelection?.selections.reduce(
				(acc, selection) => acc + selection.quantity,
				0
			) || 0;

		if (totalQuantity < rule.min_selection) {
			return `Please select at least ${rule.min_selection} option${rule.min_selection > 1 ? "s" : ""}`;
		}
		if (totalQuantity > rule.max_selection) {
			return `Please select no more than ${rule.max_selection} option${rule.max_selection > 1 ? "s" : ""}`;
		}
		return null;
	};

	return (
		<div className="gap-y-4 grid">
			{popularItems.length > 0 && (
				<div className="w-full grid md:grid-cols-3 gap-2">
					{popularItems.map((item: MenuItem, index: number) => {
						return (
							<div
								key={index}
								className="p-3 grid grid-cols-4 justify-between rounded-xl bg-amigoswhite"
							>
								<div className="col-span-3">
									<div className="text-xl text-amigosred font-bold">
										#{index + 1} most ordered item!
									</div>
									<div className="flex gap-4">
										<div className="text-xl font-bold">{item.name}</div>
										<div className="text-xl">
											${(item.price / 100).toFixed(2)}
										</div>
									</div>
								</div>

								<div className="flex items-center justify-center">
									<PlusCircle
										onClick={() => openModifications(item)}
										className="transition hover:rotate-12 hover:text-amigosred"
										width={36}
										height={36}
										strokeWidth={2}
									/>
								</div>
							</div>
						);
					})}
				</div>
			)}

			<Accordion>
				{categories.map((category: Category, index) => {
					const categoryItems = menu.filter(
						(item: MenuItem) => item.category_id === category.category_id
					);

					if (categoryItems.length === 0) return null;

					return (
						<Accordion.Item
							eventKey={`${index + 1}`}
							key={category.category_id}
						>
							<Accordion.Header>
								<div className="text-xl font-bold">{category.name}</div>
							</Accordion.Header>
							<Accordion.Body>
								<ListGroup variant="flush">
									{categoryItems.map((item: MenuItem) => (
										<ListGroup.Item
											key={item.item_id}
											className="d-flex justify-content-between align-items-center"
										>
											<span>
												{item.name + " - $" + (item.price / 100).toFixed(2)}
											</span>
											<div
												className="icon"
												onClick={() => openModifications(item)}
											>
												<PlusCircle width={24} height={24} strokeWidth={2} />
											</div>
										</ListGroup.Item>
									))}
								</ListGroup>
							</Accordion.Body>
						</Accordion.Item>
					);
				})}
			</Accordion>

			<Modal open={open} onClose={() => setOpen(false)}>
				<div className="text-center flex flex-col items-center w-56 lg:w-96">
					<div className="my-4 space-y-2">
						<div className="">
							<div className="text-lg font-black text-gray-800">
								{workingItem?.name}
							</div>
							<div className="text-sm text-gray-500">
								{workingItem
									? "$" + (calculateItemPrice(workingItem) / 100).toFixed(2)
									: "$0.00"}
							</div>
						</div>

						<div className="space-y-4 max-h-64 overflow-y-auto">
							{menuItem?.rules?.map((rule: Rule) => {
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
												<div className="text-xs text-gray-500">
													No components available for this rule
												</div>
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
																handleComponentChange(rule.rule_id, component);
															}}
														>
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
										</div>
									</div>
								);
							})}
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
							}}
						>
							<div className="uppercase">
								{areAllRulesValid() ? "Add" : "Complete Selection"}
							</div>
						</div>

						<div
							className="btn btn-light w-full"
							onClick={() => setOpen(false)}
						>
							<div className="uppercase">Cancel</div>
						</div>
					</div>
				</div>
			</Modal>

			{/* Centered Stackable Popups at the Bottom */}
			<div
				className="position-fixed bottom-0 start-50 translate-middle-x p-3"
				style={{ zIndex: 1051, maxWidth: "300px", width: "100%" }}
			>
				{popups.map((popup) => (
					<div
						key={popup.id}
						className="toast show mb-2"
						style={{
							backgroundColor: "#140a02",
							color: "#fff6eb",
							animation: "fade-in-out 3s",
							borderRadius: "8px",
						}}
					>
						<div className="toast-body d-flex align-items-center">
							<CheckCircle className="me-2" size={24} />
							{popup.message}
							<div
								className="progress ms-2"
								style={{ height: "4px", flexGrow: 1 }}
							>
								<div
									className="progress-bar"
									style={{ width: "100%", animation: "progress 3s linear" }}
								/>
							</div>
						</div>
					</div>
				))}
			</div>

			<style jsx>{`
				@keyframes fade-in-out {
					0% {
						opacity: 0;
					}
					10% {
						opacity: 1;
					}
					90% {
						opacity: 1;
					}
					100% {
						opacity: 0;
					}
				}
				@keyframes progress {
					from {
						width: 100%;
					}
					to {
						width: 0;
					}
				}
			`}</style>
		</div>
	);
}
