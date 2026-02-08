"use client";

import { Switch } from "@headlessui/react";
import { twMerge } from "tailwind-merge";

interface ToggleRowProps {
	label: string;
	checked: boolean;
	onChange: (value: boolean) => void;
}

export default function ToggleRow({
	label,
	checked,
	onChange,
}: ToggleRowProps) {
	return (
		<div className="flex items-center justify-between">
			<span className="text-sm font-medium text-gray-700">{label}</span>
			<Switch
				checked={checked}
				onChange={onChange}
				className={twMerge(
					"relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-zirple-300 focus:ring-offset-2",
					checked ? "bg-zirple-300" : "bg-gray-200",
				)}>
				<span
					className={twMerge(
						"pointer-events- inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out",
						checked ? "translate-x-5" : "translate-x-0",
					)}
				/>
			</Switch>
		</div>
	);
}
