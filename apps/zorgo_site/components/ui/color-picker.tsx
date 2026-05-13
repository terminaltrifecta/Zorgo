"use client";

import React, { useState, useEffect } from "react";
import { Input } from "@headlessui/react";
import { twMerge } from "tailwind-merge";

interface ColorPickerProps {
	value: string;
	onChange: (color: string) => void;
	label?: string;
	className?: string;
}

export function ColorPicker({
	value,
	onChange,
	label,
	className,
}: ColorPickerProps) {
	const [inputValue, setInputValue] = useState(value);
	const [isValid, setIsValid] = useState(true);

	const hexRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;

	useEffect(() => {
		setInputValue(value);
	}, [value]);

	const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		let newValue = e.target.value;

		// Add # if not present
		if (newValue && !newValue.startsWith("#")) {
			newValue = "#" + newValue;
		}

		setInputValue(newValue);

		// Validate and update parent
		if (hexRegex.test(newValue)) {
			setIsValid(true);
			onChange(newValue);
		} else {
			setIsValid(false);
		}
	};

	const handleColorPickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const newValue = e.target.value;
		setInputValue(newValue);
		setIsValid(true);
		onChange(newValue);
	};

	return (
		<div className={twMerge("flex flex-col gap-2", className)}>
			{label && (
				<label className="text-sm font-medium text-white/60">{label}</label>
			)}
			<div className="flex items-center gap-3">
				{/* Native color picker */}
				<div
					className="relative w-12 h-12 rounded-lg overflow-hidden border-2 border-faintWhite cursor-pointer shadow-sm hover:shadow-md transition-shadow"
					style={{ backgroundColor: isValid ? inputValue : "#ffffff" }}
				>
					<input
						type="color"
						value={isValid ? inputValue : "#ffffff"}
						onChange={handleColorPickerChange}
						className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
					/>
				</div>

				{/* Hex input */}
				<Input
					type="text"
					value={inputValue}
					onChange={handleInputChange}
					placeholder="#000000"
					maxLength={7}
					className={twMerge(
						"flex-1 px-4 py-3 rounded-xl border-2 font-mono text-sm uppercase outline-none transition-colors",
						"bg-lighterBg text-white placeholder:text-white/40 border-transparent focus:border-faintWhite",
						isValid
							? ""
							: "border-red-500/60 bg-red-500/10 text-red-200 placeholder:text-red-200/50"
					)}
				/>
			</div>
			{!isValid && (
				<span className="text-xs text-red-300">
					Please enter a valid hex color (e.g., #6636BF)
				</span>
			)}
		</div>
	);
}

export default ColorPicker;

