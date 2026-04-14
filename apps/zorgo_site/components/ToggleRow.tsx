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
			<span className="text-sm font-medium text-white/60">{label}</span>
			<Switch
				checked={checked}
				onChange={onChange}
				className={twMerge(
					"relative inline-flex h-7 w-12 items-center rounded-full transition-colors border border-white/10",
					checked ? "bg-white/20" : "bg-lighterBg/60",
				)}>
				<span
					className={twMerge(
						"inline-block h-5 w-5 transform rounded-full transition-transform shadow-xl",
						checked ? "translate-x-6 bg-white" : "translate-x-1 bg-white/60",
					)}
				/>
			</Switch>
		</div>
	);
}
