"use client";

import "bootstrap/dist/css/bootstrap.css";
import React, { useEffect, useMemo, useState } from "react";
import { RootState } from "@/lib/store";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import CartItem from "../components/Cart/CartItem";
import { OrderedItemData } from "../interfaces";
import Dropdown from "../components/Dropdown";
import Link from "next/link";
import { isClosed, validatePromoCode } from "../utils/menuUtils";
import LastMinuteAddOnsModal from "../components/LastMinuteAddOnsModal";
import { ChevronsDown } from "lucide-react";
import PromoCode from "../components/PromoCode";
import { setSelectedPromotion } from "@/slices/promotionSlice";
import { setCustomer } from "@/slices/cartSlice";
import Button from "../components/Button";
import { supabase } from "../supabase";

export default function Cart() {
	const dispatch = useAppDispatch();

	const [closed, setClosed] = useState(true);
	const [showAddOnsModal, setShowAddOnsModal] = useState(false);
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [email, setEmail] = useState("");
	const [phone, setPhone] = useState("");
	const [errors, setErrors] = useState({
		firstName: false,
		lastName: false,
		email: false,
		phone: false,
	});

	// Validation functions
	const validateEmail = (email: string): boolean => {
		const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
		return emailRegex.test(email);
	};

	const validatePhone = (phone: string): boolean => {
		const digitsOnly = phone.replace(/\D/g, "");
		return digitsOnly.length === 10 || digitsOnly.length === 11;
	};

	const cart = useAppSelector((state: RootState) => state.cart.value);
	const itemCount = cart.reduce((a, v) => a + v.quantity, 0);
	const hours = useAppSelector((state: RootState) => state.menu.hours);
	const locationState = useAppSelector((state: RootState) => state.location);
	const promocode = useAppSelector(
		(state: RootState) => state.promotions.promocode
	);
	const selectedPromotion = useAppSelector(
		(state: RootState) => state.promotions.selectedPromotion
	);
	const customer = useAppSelector((state: RootState) => state.cart.customer);

	useEffect(() => {
		const location = locationState.locations.find(
			(loc) => loc.location_id === locationState.selectedLocation
		);

		console.log(location)
		console.log(isClosed(new Date(), location!, location?.force_close))
		// setClosed(isClosed(new Date(), location!, location?.force_close));
		setClosed(false);
	}, [hours, locationState]);

	const subtotal = useMemo(() => {
		return cart.reduce((a, v) => {
			// Calculate base price
			const basePrice = (v.price / 100) * v.quantity;
			// Add selection upcharges
			const selectionsUpcharges = v.selections?.reduce((ruleSum, ruleSelection) => {
				return ruleSum + ruleSelection.selections.reduce((selSum, selection) => {
					return selSum + ((selection.upcharge / 100) * selection.quantity);
				}, 0);
			}, 0) || 0;
			return a + basePrice + selectionsUpcharges;
		}, 0);
	}, [cart]);

	const savings = useMemo(() => {
		if (!selectedPromotion) return 0;
		if (selectedPromotion.promotion_type_id === 1) {
			// percentage
			return subtotal * (selectedPromotion.discount_value / 100);
		} else {
			// fixed
			return selectedPromotion.discount_value / 100;
		}
	}, [subtotal, selectedPromotion]);

	const tax = useMemo(() => {
		return subtotal * 0.06; // 6% tax
	}, [subtotal]);

	const total = useMemo(() => {
		return subtotal - savings + tax;
	}, [subtotal, savings, tax]);

	const isFormValid = useMemo(() => {
		return (
			firstName.trim() !== "" &&
			lastName.trim() !== "" &&
			email.trim() !== "" &&
			phone.trim() !== "" &&
			validateEmail(email) &&
			validatePhone(phone)
		);
	}, [firstName, lastName, email, phone]);

	const getValidationErrors = useMemo(() => {
		const errors: string[] = [];
		if (!validateEmail(email) && email.trim() !== "") errors.push("Your email is invalid");
		if (!validatePhone(phone) && phone.trim() !== "") errors.push("Your phone number is invalid");
		return errors;
	}, [firstName, lastName, email, phone]);

	const formatPhoneNumber = (value: string) => {
		const cleaned = value.replace(/\D/g, "");
		const hasCountryCode = cleaned.length > 10;
		const digitsForMask = hasCountryCode ? cleaned.slice(1) : cleaned;
		const match = digitsForMask.match(/^(\d{0,3})(\d{0,3})(\d{0,4})$/);
		if (!match) return value;
		const [, area, prefix, line] = match;
		let formatted = "";

		// Only add formatting when there are digits after the formatting character
		if (area && area.length === 3 && prefix) {
			// We have area code and at least one prefix digit - add parentheses
			formatted = `(${area}) ${prefix}`;
			// Only add hyphen if we have prefix AND line digits
			if (prefix.length === 3 && line) {
				formatted += `-${line}`;
			}
		} else {
			// Less than 3 area digits, or no prefix yet - just show raw digits
			formatted = area || "";
			if (prefix) formatted += prefix;
			if (line) formatted += line;
		}

		if (hasCountryCode) formatted = `+1 ${formatted}`;
		return formatted;
	};

	const onApplyPromotion = async (promoCode: string) => {
		try {
			const { valid, promotion, message } = await validatePromoCode(
				promoCode,
				1,
				locationState.selectedLocation || undefined,
				cart.map((item) => item.item_id)
			);

			if (valid && promotion) {
				dispatch(setSelectedPromotion(promotion));
				alert("Promo code applied successfully!");
			} else {
				alert(message || "Invalid promo code.");
			}
		} catch (error) {
			console.error("Error applying promo code:", error);
			alert("Error applying promo code.");
		}
	};

	return (
		<div className="p-4">
			<div className="fs-1">Shopping Cart</div>
			<div className="fs-3 fw-light">Total Items: {itemCount}</div>
			{cart.length === 0 ? (
				<p>The cart is empty.</p>
			) : (
				cart.map((item: OrderedItemData, i: number) => (
					<CartItem
						key={i}
						item_name={item.item_name}
						item_index={i}
						price={item.price}
						quantity={item.quantity}
						comments={item.comments}
						components={item.components}
					/>
				))
			)}

			<br />
			<div className="bg-amigoswhite whiteBorder p-4 space-y-4">
				<div className="">
					<div className="text-sm text-slate-500">
						Subtotal: ${subtotal.toFixed(2)}
					</div>
					{selectedPromotion && (
						<div className="text-sm text-red-500">
							Applied Savings: -${savings.toFixed(2)}
						</div>
					)}
					<div className="text-sm text-slate-500">Tax: ${tax.toFixed(2)}</div>
					<div className="text-lg">Total: ${total.toFixed(2)}</div>
				</div>

				{/* Customer Information Form */}
				<div className="space-y-4">
					<div className="text-lg font-semibold">Customer Information</div>
					<div className="flex space-x-4">
						<input
							value={firstName}
							onChange={(e) => {
								setFirstName(e.target.value);
								dispatch(setCustomer({ first_name: e.target.value }));
								if (errors.firstName) setErrors((prev) => ({ ...prev, firstName: false }));
							}}
							onBlur={() => {
								if (firstName.trim() === "") {
									setErrors((prev) => ({ ...prev, firstName: true }));
								}
							}}
							className={`flex-1 p-3 rounded-xl border ${
								errors.firstName
									? "border-red-500 bg-red-100"
									: "border-slate-300"
							}`}
							placeholder="First Name"
						/>
						<input
							value={lastName}
							onChange={(e) => {
								setLastName(e.target.value);
								dispatch(setCustomer({ last_name: e.target.value }));
								if (errors.lastName) setErrors((prev) => ({ ...prev, lastName: false }));
							}}
							onBlur={() => {
								if (lastName.trim() === "") {
									setErrors((prev) => ({ ...prev, lastName: true }));
								}
							}}
							className={`flex-1 p-3 rounded-xl border ${
								errors.lastName
									? "border-red-500 bg-red-100"
									: "border-slate-300"
							}`}
							placeholder="Last Name"
						/>
					</div>
					<input
						value={email}
						onChange={(e) => {
							setEmail(e.target.value);
							dispatch(setCustomer({ email: e.target.value }));
							if (errors.email) setErrors((prev) => ({ ...prev, email: false }));
						}}
						onBlur={() => {
							if (!validateEmail(email)) {
								setErrors((prev) => ({ ...prev, email: true }));
							}
						}}
						className={`w-full p-3 rounded-xl border ${
							errors.email ? "border-red-500 bg-red-100" : "border-slate-300"
						}`}
						placeholder="Email Address"
						type="email"
					/>
					<input
						type="tel"
						value={phone}
						onChange={(e) => {
							const digitsOnly = e.target.value.replace(/\D/g, "");
							const formatted = formatPhoneNumber(digitsOnly);
							setPhone(formatted);
							dispatch(setCustomer({ phone: digitsOnly }));
							if (errors.phone) setErrors((prev) => ({ ...prev, phone: false }));
						}}
						onBlur={() => {
							if (!validatePhone(phone)) {
								setErrors((prev) => ({ ...prev, phone: true }));
							}
						}}
						className={`w-full p-3 rounded-xl border ${
							errors.phone ? "border-red-500 bg-red-100" : "border-slate-300"
						}`}
						placeholder="(555) 123-4567"
						maxLength={17}
					/>
				</div>

				<div className="buttonContainer flex flex-col space-y-4">
					<Dropdown />
					{/* <PromoCode onApply={onApplyPromotion} /> */}
					{closed ? (
						<Button disabled variant="bigRed" className="h-[4.5rem] p-3">
							Not accepting orders
						</Button>
					) : (
						<>
							<Button
								disabled={!isFormValid || cart.length === 0}
								variant="bigRed"
								className={`h-[4.5rem] p-3 ${(!isFormValid || cart.length === 0) ? "bg-black cursor-not-allowed" : ""}`}
								onClick={() => setShowAddOnsModal(true)}
							>
								Checkout
							</Button>
							{!isFormValid && getValidationErrors.length > 0 && (
								<div className="text-red-500 text-sm space-y-1 px-2">
									{getValidationErrors.map((error, index) => (
										<div key={index}>• {error}</div>
									))}
								</div>
							)}
						</>
					)}
				</div>
				<LastMinuteAddOnsModal
					open={showAddOnsModal}
					onClose={() => setShowAddOnsModal(false)}
				/>
			</div>
			<br />
		</div>
	);
}
