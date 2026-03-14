"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useCart } from "../../hooks/useCart";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(email: string): boolean {
	return EMAIL_REGEX.test(email);
}

function validatePhone(phone: string): boolean {
	const digitsOnly = phone.replace(/\D/g, "");
	return digitsOnly.length === 10 || digitsOnly.length === 11;
}

function formatPhoneNumber(value: string): string {
	const cleaned = value.replace(/\D/g, "");
	const hasCountryCode = cleaned.length > 10;
	const digitsForMask = hasCountryCode ? cleaned.slice(1) : cleaned;
	const match = digitsForMask.match(/^(\d{0,3})(\d{0,3})(\d{0,4})$/);
	if (!match) return value;
	const [, area, prefix, line] = match;
	let formatted = "";
	if (area && area.length === 3 && prefix) {
		formatted = `(${area}) ${prefix}`;
		if (prefix.length === 3 && line) formatted += `-${line}`;
	} else {
		formatted = area || "";
		if (prefix) formatted += prefix;
		if (line) formatted += line;
	}
	if (hasCountryCode) formatted = `+1 ${formatted}`;
	return formatted;
}

export interface CustomerFormValidation {
	isValid: boolean;
	errors: string[];
}

export interface CustomerFormProps {
	onValidationChange: (result: CustomerFormValidation) => void;
}

export function CustomerForm({ onValidationChange }: CustomerFormProps) {
	const { customer, setCustomer } = useCart();
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [email, setEmail] = useState("");
	const [phone, setPhone] = useState("");
	const [fieldErrors, setFieldErrors] = useState({
		firstName: false,
		lastName: false,
		email: false,
		phone: false,
	});

	useEffect(() => {
		if (customer.first_name) setFirstName(customer.first_name);
		if (customer.last_name) setLastName(customer.last_name);
		if (customer.email) setEmail(customer.email);
		if (customer.phone) setPhone(formatPhoneNumber(customer.phone));
	}, []);

	const validationErrors = useMemo(() => {
		const errs: string[] = [];
		if (!validateEmail(email) && email.trim() !== "")
			errs.push("Your email is invalid");
		if (!validatePhone(phone) && phone.trim() !== "")
			errs.push("Your phone number is invalid");
		return errs;
	}, [email, phone]);

	const isValid = useMemo(
		() =>
			firstName.trim() !== "" &&
			lastName.trim() !== "" &&
			email.trim() !== "" &&
			phone.trim() !== "" &&
			validateEmail(email) &&
			validatePhone(phone) &&
			validationErrors.length === 0,
		[firstName, lastName, email, phone, validationErrors.length]
	);

	useEffect(() => {
		onValidationChange({ isValid, errors: validationErrors });
	}, [isValid, validationErrors, onValidationChange]);

	const updateCustomer = useCallback(
		(updates: Partial<typeof customer>) => {
			setCustomer({ ...customer, ...updates });
		},
		[customer, setCustomer]
	);

	const inputClass = (hasError: boolean) =>
		`w-full p-3 rounded-xl border normal-case outline-none focus:ring-2 focus:ring-slate-400 ${
			hasError ? "border-red-500 bg-red-50" : "border-slate-300"
		}`;

	return (
		<div className="space-y-4">
			<div className="text-lg font-semibold text-slate-800">
				Customer Information
			</div>
			<div className="grid grid-cols-2 gap-2">
				<input
					type="text"
					autoComplete="given-name"
					value={firstName}
					onChange={(e) => {
						const v = e.target.value;
						setFirstName(v);
						updateCustomer({ first_name: v });
						if (fieldErrors.firstName)
							setFieldErrors((p) => ({ ...p, firstName: false }));
					}}
					onBlur={() =>
						setFieldErrors((p) => ({
							...p,
							firstName: firstName.trim() === "",
						}))
					}
					className={inputClass(fieldErrors.firstName)}
					placeholder="First Name"
				/>
				<input
					type="text"
					autoComplete="family-name"
					value={lastName}
					onChange={(e) => {
						const v = e.target.value;
						setLastName(v);
						updateCustomer({ last_name: v });
						if (fieldErrors.lastName)
							setFieldErrors((p) => ({ ...p, lastName: false }));
					}}
					onBlur={() =>
						setFieldErrors((p) => ({
							...p,
							lastName: lastName.trim() === "",
						}))
					}
					className={inputClass(fieldErrors.lastName)}
					placeholder="Last Name"
				/>
			</div>
			<input
				type="email"
				autoComplete="email"
				value={email}
				onChange={(e) => {
					setEmail(e.target.value);
					updateCustomer({ email: e.target.value });
					if (fieldErrors.email)
						setFieldErrors((p) => ({ ...p, email: false }));
				}}
				onBlur={() =>
					setFieldErrors((p) => ({
						...p,
						email: !validateEmail(email) && email.trim() !== "",
					}))
				}
				className={inputClass(fieldErrors.email)}
				placeholder="Email Address"
			/>
			<input
				type="tel"
				value={phone}
				onChange={(e) => {
					const digitsOnly = e.target.value.replace(/\D/g, "");
					const formatted = formatPhoneNumber(digitsOnly);
					setPhone(formatted);
					updateCustomer({ phone: digitsOnly });
					if (fieldErrors.phone)
						setFieldErrors((p) => ({ ...p, phone: false }));
				}}
				onBlur={() =>
					setFieldErrors((p) => ({
						...p,
						phone: !validatePhone(phone) && phone.trim() !== "",
					}))
				}
				className={inputClass(fieldErrors.phone)}
				placeholder="(555) 123-4567"
				maxLength={17}
			/>
		</div>
	);
}
