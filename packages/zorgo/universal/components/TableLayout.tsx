import React from "react";
import { Table } from "../schemas";
import { TableBlock } from "./tables/TableBlock";

interface TableLayoutProps {
	tables: Table[];
	/** Extra space (in grid units) added beyond the outermost table on each axis. */
	padding?: number;
	/** Minimum canvas width in grid units. Prevents an empty/small canvas from collapsing. */
	minWidth?: number;
	/** Minimum canvas height in grid units. */
	minHeight?: number;
	onTableClick?: (table: Table) => void;
}

export function TableLayout({
	tables,
	padding = 0,
	minWidth = 0,
	minHeight = 0,
	onTableClick,
}: TableLayoutProps) {
	const rawMaxX = Math.max(...tables.map((t) => t.x + t.w), 0);
	const rawMaxY = Math.max(...tables.map((t) => t.y + t.h), 0);
	// Floor at 1 to avoid division by zero with degenerate inputs.
	const effectiveW = Math.max(rawMaxX + padding, minWidth, 1);
	const effectiveH = Math.max(rawMaxY + padding, minHeight, 1);

	return (
		<div className="relative h-full w-full">
			{tables.map((table) => (
				<div
					key={`${table.location_id}-${table.table_number}`}
					className="absolute"
					style={{
						left: `${(table.x / effectiveW) * 100}%`,
						top: `${(table.y / effectiveH) * 100}%`,
						width: `${(table.w / effectiveW) * 100}%`,
						height: `${(table.h / effectiveH) * 100}%`,
					}}
				>
					<TableBlock table={table} onClick={onTableClick} />
				</div>
			))}
		</div>
	);
}
