"use client";

import React from "react";

export interface CheckoutContactValidation {
	isValid: boolean;
	errors: string[];
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCheckoutEmail(email: string): boolean {
	return EMAIL_REGEX.test(email);
}

export function validateCheckoutPhone(phone: string): boolean {
	const digitsOnly = phone.replace(/\D/g, "");
	return digitsOnly.length === 10 || digitsOnly.length === 11;
}

export function formatCheckoutPhoneDisplay(value: string): string {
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

export function computeCheckoutContactValidation(params: {
	firstName: string;
	lastName: string;
	email: string;
	phone: string;
}): CheckoutContactValidation {
	const errs: string[] = [];
	if (!validateCheckoutEmail(params.email) && params.email.trim() !== "")
		errs.push("Your email is invalid");
	if (!validateCheckoutPhone(params.phone) && params.phone.trim() !== "")
		errs.push("Your phone number is invalid");

	const isValid =
		params.firstName.trim() !== "" &&
		params.lastName.trim() !== "" &&
		params.email.trim() !== "" &&
		params.phone.trim() !== "" &&
		validateCheckoutEmail(params.email) &&
		validateCheckoutPhone(params.phone) &&
		errs.length === 0;

	return { isValid, errors: errs };
}

export interface CheckoutCustomerNameFieldsProps {
	firstName: string;
	lastName: string;
	onFirstNameChange: (value: string) => void;
	onLastNameChange: (value: string) => void;
	onFirstNameBlur: () => void;
	onLastNameBlur: () => void;
	firstNameInputClassName: string;
	lastNameInputClassName: string;
}

export function CheckoutCustomerNameFields({
	firstName,
	lastName,
	onFirstNameChange,
	onLastNameChange,
	onFirstNameBlur,
	onLastNameBlur,
	firstNameInputClassName,
	lastNameInputClassName,
}: CheckoutCustomerNameFieldsProps) {
	return (
		<div className="grid grid-cols-2 gap-2">
			<input
				type="text"
				autoComplete="given-name"
				value={firstName}
				onChange={(e) => onFirstNameChange(e.target.value)}
				onBlur={onFirstNameBlur}
				className={firstNameInputClassName}
				placeholder="First Name"
			/>
			<input
				type="text"
				autoComplete="family-name"
				value={lastName}
				onChange={(e) => onLastNameChange(e.target.value)}
				onBlur={onLastNameBlur}
				className={lastNameInputClassName}
				placeholder="Last Name"
			/>
		</div>
	);
}

export interface CheckoutCustomerEmailFieldProps {
	email: string;
	onChange: (value: string) => void;
	onBlur: () => void;
	inputClassName: string;
}

export function CheckoutCustomerEmailField({
	email,
	onChange,
	onBlur,
	inputClassName,
}: CheckoutCustomerEmailFieldProps) {
	return (
		<input
			type="email"
			autoComplete="email"
			value={email}
			onChange={(e) => onChange(e.target.value)}
			onBlur={onBlur}
			className={inputClassName}
			placeholder="Email Address"
		/>
	);
}

export interface CheckoutCustomerPhoneFieldProps {
	phone: string;
	onChange: (value: string) => void;
	onBlur: () => void;
	inputClassName: string;
}

export function CheckoutCustomerPhoneField({
	phone,
	onChange,
	onBlur,
	inputClassName,
}: CheckoutCustomerPhoneFieldProps) {
	return (
		<input
			type="tel"
			value={phone}
			onChange={(e) => onChange(e.target.value)}
			onBlur={onBlur}
			className={inputClassName}
			placeholder="(555) 123-4567"
			maxLength={17}
		/>
	);
}
