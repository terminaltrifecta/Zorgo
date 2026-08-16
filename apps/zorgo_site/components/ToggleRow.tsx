"use client";

import { Switch } from "@headlessui/react";
import { twMerge } from "tailwind-merge";

interface ToggleRowProps {
	label: string;
	checked: boolean;
	onChange: (value: boolean) => void;
	/** Second line under the label: what the toggle means, or the state it is in now. */
	description?: React.ReactNode;
	disabled?: boolean;
	/** Left rail marking the row as deviating from whatever its default was. */
	accent?: "added" | "removed";
}

export default function ToggleRow({
	label,
	checked,
	onChange,
	description,
	disabled,
	accent,
}: ToggleRowProps) {
	return (
		<div
			className={twMerge(
				"flex items-center justify-between gap-4 transition-colors",
				accent && "-ml-3 border-l-2 pl-3",
				accent === "added" && "border-emerald-400/60",
				accent === "removed" && "border-amber-400/60",
				disabled && "opacity-40",
			)}
		>
			<span className="flex min-w-0 flex-col gap-0.5">
				<span className="text-sm font-medium text-white/60">{label}</span>
				{description ? (
					<span className="text-xs text-white/40">{description}</span>
				) : null}
			</span>
			<Switch
				checked={checked}
				onChange={onChange}
				disabled={disabled}
				className={twMerge(
					"relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors border border-white/10",
					checked ? "bg-white/20" : "bg-lighterBg/60",
					disabled && "cursor-not-allowed",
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
