"use client";

import React from "react";

const LABEL_CLASS = "text-sm font-medium text-zinc-800";
const INPUT_CLASS =
	"mt-1 w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none focus:border-zinc-500";

export interface CateringDatetimeFieldProps {
	id: string;
	label?: string;
	min: string;
	value: string;
	onChange: (value: string) => void;
	labelClassName?: string;
	inputClassName?: string;
}

export function CateringDatetimeField({
	id,
	label = "Date and time",
	min,
	value,
	onChange,
	labelClassName = LABEL_CLASS,
	inputClassName = INPUT_CLASS,
}: CateringDatetimeFieldProps) {
	return (
		<div>
			<label htmlFor={id} className={labelClassName}>
				{label}
			</label>
			<input
				id={id}
				type="datetime-local"
				min={min}
				className={inputClassName}
				value={value}
				onChange={(e) => onChange(e.target.value)}
			/>
		</div>
	);
}
