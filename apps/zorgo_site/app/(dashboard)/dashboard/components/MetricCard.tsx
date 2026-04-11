"use client";

import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { dashboardDarkCardClass } from "../developer/devMetricsUi";

export type MetricCardSize = "small" | "default" | "big" | "tall";

interface MetricCardProps {
	children: ReactNode;
	size?: MetricCardSize;
	selected?: boolean;
	onClick?: () => void;
	loading?: boolean;
	error?: string;
	label?: string;
	className?: string;
	/** Match developer metrics: dark shell, light gray card, white text. */
	dashboardDark?: boolean;
}

const paddingBySize: Record<MetricCardSize, string> = {
	small: "px-3 py-2 sm:px-4 sm:py-3",
	default: "px-4 py-3 sm:px-5 sm:py-4",
	big: "px-4 py-4 sm:px-6 sm:py-5",
	tall: "px-4 py-3 sm:px-5 sm:py-4",
};

export function gridSpanClass(
	size: MetricCardSize = "default",
): string | undefined {
	if (size === "big") return "sm:col-span-2";
	return undefined;
}

export function MetricCard({
	children,
	size = "default",
	selected,
	onClick,
	loading,
	error,
	label,
	className,
	dashboardDark,
}: MetricCardProps) {
	const Tag = onClick ? "button" : "div";

	return (
		<Tag
			type={onClick ? "button" : undefined}
			onClick={onClick}
			aria-label={label}
			className={cn(
				"text-left w-full transition-[box-shadow,border-color]",
				dashboardDark
					? cn(
							dashboardDarkCardClass,
							"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
							selected &&
								"ring-2 ring-primary/60 border-primary/50 bg-white/[0.08]",
							onClick &&
								"cursor-pointer hover:border-white/25 hover:bg-white/[0.06]",
						)
					: cn(
							"rounded-lg border border-border bg-card text-card-foreground shadow-sm",
							"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
							selected && "ring-2 ring-primary/50 border-primary/60 bg-primary/5",
							onClick &&
								"cursor-pointer hover:border-muted-foreground/25 hover:shadow",
						),
				className,
			)}
		>
			<div
				className={cn(
					"flex flex-col",
					paddingBySize[size],
					size === "tall" && "min-h-[200px]",
				)}
			>
				{error ? (
					<p className="text-sm text-destructive">
						Couldn&apos;t load. Try again or change the date range.
					</p>
				) : loading ? (
					<div
						className={cn(
							"text-sm",
							dashboardDark ? "text-white/70" : "text-muted-foreground",
						)}
					>
						Loading…
					</div>
				) : (
					children
				)}
			</div>
		</Tag>
	);
}
