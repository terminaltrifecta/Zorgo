import React from "react";
import { Table } from "../schemas";

interface TableLayoutProps {
	tables: Table[];
	onTableClick?: (table: Table) => void;
}

export function TableLayout({ tables, onTableClick }: TableLayoutProps) {
	const maxX = Math.max(...tables.map((t) => t.x + t.w), 0);
	const maxY = Math.max(...tables.map((t) => t.y + t.h), 0);

	return (
		<div className="relative w-full h-full">
			{tables.map((table) => (
				<TableCell
					key={`${table.location_id}-${table.table_number}`}
					table={table}
					maxX={maxX}
					maxY={maxY}
					onClick={onTableClick}
				/>
			))}
		</div>
	);
}

interface TableCellProps {
	table: Table;
	maxX: number;
	maxY: number;
	onClick?: (table: Table) => void;
}

function TableCell({ table, maxX, maxY, onClick }: TableCellProps) {
	return (
		<div
			className="absolute"
			onClick={() => onClick?.(table)}
			style={{
				position: "absolute",
				left: `${(table.x / maxX) * 100}%`,
				top: `${(table.y / maxY) * 100}%`,
				width: `${(table.w / maxX) * 100}%`,
				height: `${(table.h / maxY) * 100}%`,
				borderRadius: table.shape === "round" ? "50%" : 4,
				cursor: onClick ? "pointer" : "default",
				// TODO: apply branding colors, available/unavailable visual states, diagonal stripe for reservable: false
			}}>
			<span>{table.label ?? table.table_number}</span>
		</div>
	);
}
