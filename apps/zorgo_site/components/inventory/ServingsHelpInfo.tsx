"use client";

import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface ServingsHelpInfoProps {
	/** Label shown beside the info icon. Defaults to "Servings". */
	label?: string;
	/** Show only the info icon (no label text). */
	iconOnly?: boolean;
	/** Match the surrounding modal theme. */
	variant?: "dark" | "light";
	className?: string;
}

export function ServingsHelpInfo({
	label = "Servings",
	iconOnly = false,
	variant = "dark",
	className,
}: ServingsHelpInfoProps) {
	const isDark = variant === "dark";

	return (
		<Popover>
			<PopoverTrigger asChild>
				<button
					type="button"
					className={cn(
						"inline-flex items-center gap-1.5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
						iconOnly ? "p-1" : "",
						isDark
							? "text-white/50 hover:text-white/80 focus-visible:ring-white/30 focus-visible:ring-offset-primaryBg"
							: "text-neutral-600 hover:text-neutral-900 focus-visible:ring-neutral-400 focus-visible:ring-offset-white",
						className,
					)}
					aria-label={`What ${label.toLowerCase()} means`}
				>
					{!iconOnly && <span className="text-sm">{label}</span>}
					<Info className={cn("shrink-0 opacity-80", iconOnly ? "h-4 w-4" : "h-3.5 w-3.5")} aria-hidden />
				</button>
			</PopoverTrigger>
			<PopoverContent
				align="end"
				side="top"
				className={cn(
					"w-80 border p-4 shadow-lg",
					isDark
						? "border-faintWhite/40 bg-primaryBg text-white"
						: "border-neutral-200 bg-white text-neutral-900",
				)}
			>
				<div className="grid gap-3 text-sm leading-relaxed">
					<p className={cn("font-semibold", isDark ? "text-white" : "text-neutral-900")}>
						What counts as a serving?
					</p>
					<p className={isDark ? "text-white/75" : "text-neutral-700"}>
						A serving is however you portion this component in the kitchen — one scoop,
						ladle, cup, or your usual prep amount. It is not the same as a customer-facing
						menu portion.
					</p>
					<p className={isDark ? "text-white/75" : "text-neutral-700"}>
						Enter how many of those portions go into <strong className="font-medium">one</strong>{" "}
						menu item. A smaller item might use 1; a larger item might use 2.
					</p>
					<p className={cn("text-xs", isDark ? "text-white/55" : "text-neutral-500")}>
						Start with your best estimate — 1 is a common default. Inventory can refine
						these over time when you restock and correct stock counts.
					</p>
				</div>
			</PopoverContent>
		</Popover>
	);
}
