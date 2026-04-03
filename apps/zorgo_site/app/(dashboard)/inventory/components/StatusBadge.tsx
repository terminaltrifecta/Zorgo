"use client";

import { cn } from "@/lib/utils";

const statusConfig = {
	red: { label: "Low", bg: "bg-red-100 dark:bg-red-900/30", text: "text-red-700 dark:text-red-400", dot: "bg-red-500" },
	yellow: { label: "Watch", bg: "bg-amber-100 dark:bg-amber-900/30", text: "text-amber-700 dark:text-amber-400", dot: "bg-amber-500" },
	green: { label: "Good", bg: "bg-emerald-100 dark:bg-emerald-900/30", text: "text-emerald-700 dark:text-emerald-400", dot: "bg-emerald-500" },
} as const;

export function StatusBadge({ status }: { status: "red" | "yellow" | "green" }) {
	const c = statusConfig[status];
	return (
		<span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", c.bg, c.text)}>
			<span className={cn("h-1.5 w-1.5 rounded-full", c.dot)} />
			{c.label}
		</span>
	);
}
