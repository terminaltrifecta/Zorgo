import React from "react";
import { twMerge } from "tailwind-merge";
import { Table } from "../../schemas";

interface TableBlockProps {
	table: Table;
	selected?: boolean;
	backgroundColor?: string;
	textColor?: string;
	onClick?: (table: Table) => void;
	className?: string;
}

export function TableBlock({
	table,
	selected,
	backgroundColor,
	textColor,
	onClick,
	className,
}: TableBlockProps) {
	return (
		<div
			onClick={onClick ? () => onClick(table) : undefined}
			className={twMerge(
				"relative flex h-full w-full select-none items-center justify-center overflow-hidden",
				table.shape === "round" ? "rounded-full" : "rounded-xl",
				selected && "ring-2 ring-white",
				onClick ? "cursor-pointer" : "cursor-default",
				!backgroundColor && "bg-white/15",
				!textColor && "text-white",
				table.available === false && "opacity-40",
				!table.reservable && "opacity-40",
				className,
			)}
			style={{
				...(backgroundColor && { backgroundColor }),
				...(textColor && { color: textColor }),
			}}
		>
			<span className="relative z-10 truncate px-1 text-center text-xs font-semibold leading-tight">
				{table.label ?? String(table.table_number)}
			</span>
		</div>
	);
}
