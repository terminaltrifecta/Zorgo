"use client";

import React, { useCallback, useRef } from "react";
import { Table } from "@zorgo/universal/schemas";
import { TableBlock } from "@zorgo/universal/components/tables/TableBlock";
import useTableStore from "@zorgo/universal/store/TableStore";

const DRAG_THRESHOLD_PX = 4;
type ResizeDirection = "top" | "bottom" | "left" | "right";

interface TableCanvasCellProps {
	table: Table;
	selected: boolean;
	pixelsPerUnit: number;
	zoom: number;
	onSelect: () => void;
}

export function TableCanvasCell({
	table,
	selected,
	pixelsPerUnit,
	zoom,
	onSelect,
}: TableCanvasCellProps) {
	const updateTable = useTableStore((s) => s.updateTable);

	const dragRef = useRef<{
		startX: number;
		startY: number;
		origX: number;
		origY: number;
		moved: boolean;
	} | null>(null);

	const resizeRef = useRef<{
		startX: number;
		startY: number;
		origX: number;
		origY: number;
		origW: number;
		origH: number;
		handle: ResizeDirection;
	} | null>(null);

	const snapDelta = useCallback(
		(px: number) => Math.round(px / (pixelsPerUnit * zoom)),
		[pixelsPerUnit, zoom],
	);

	const handleBodyPointerDown = useCallback(
		(e: React.PointerEvent) => {
			e.stopPropagation();
			onSelect();

			dragRef.current = {
				startX: e.clientX,
				startY: e.clientY,
				origX: table.x,
				origY: table.y,
				moved: false,
			};

			const onMove = (e: PointerEvent) => {
				const d = dragRef.current;
				if (!d) return;
				const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
				if (dist < DRAG_THRESHOLD_PX && !d.moved) return;
				d.moved = true;
				updateTable({
					...table,
					x: Math.max(0, d.origX + snapDelta(e.clientX - d.startX)),
					y: Math.max(0, d.origY + snapDelta(e.clientY - d.startY)),
				});
			};

			const onUp = () => {
				dragRef.current = null;
				window.removeEventListener("pointermove", onMove);
				window.removeEventListener("pointerup", onUp);
			};

			window.addEventListener("pointermove", onMove);
			window.addEventListener("pointerup", onUp);
		},
		[table, onSelect, updateTable, snapDelta],
	);

	const handleResizePointerDown = useCallback(
		(e: React.PointerEvent, handle: ResizeDirection) => {
			e.stopPropagation();
			e.preventDefault();

			resizeRef.current = {
				startX: e.clientX,
				startY: e.clientY,
				origX: table.x,
				origY: table.y,
				origW: table.w,
				origH: table.h,
				handle,
			};

			const onMove = (e: PointerEvent) => {
				const r = resizeRef.current;
				if (!r) return;
				const dx = snapDelta(e.clientX - r.startX);
				const dy = snapDelta(e.clientY - r.startY);
				let { origX: x, origY: y, origW: w, origH: h } = r;

				if (handle === "top") {
					y = Math.max(0, r.origY + dy);
					h = Math.max(1, r.origH - dy);
				} else if (handle === "bottom") {
					h = Math.max(1, r.origH + dy);
				} else if (handle === "left") {
					x = Math.max(0, r.origX + dx);
					w = Math.max(1, r.origW - dx);
				} else if (handle === "right") {
					w = Math.max(1, r.origW + dx);
				}

				updateTable({ ...table, x, y, w, h });
			};

			const onUp = () => {
				resizeRef.current = null;
				window.removeEventListener("pointermove", onMove);
				window.removeEventListener("pointerup", onUp);
			};

			window.addEventListener("pointermove", onMove);
			window.addEventListener("pointerup", onUp);
		},
		[table, updateTable, snapDelta],
	);

	return (
		<div
			className="relative h-full w-full cursor-grab active:cursor-grabbing"
			onPointerDown={handleBodyPointerDown}
			onClick={(e) => e.stopPropagation()}
		>
			<TableBlock
				table={table}
				selected={selected}
				className={!selected ? "hover:ring-1 hover:ring-white/30" : undefined}
			/>
			{selected && (
				<>
					<ResizeHandle direction="top" onPointerDown={(e) => handleResizePointerDown(e, "top")} />
					<ResizeHandle direction="bottom" onPointerDown={(e) => handleResizePointerDown(e, "bottom")} />
					<ResizeHandle direction="left" onPointerDown={(e) => handleResizePointerDown(e, "left")} />
					<ResizeHandle direction="right" onPointerDown={(e) => handleResizePointerDown(e, "right")} />
				</>
			)}
		</div>
	);
}

function ResizeHandle({
	direction,
	onPointerDown,
}: {
	direction: ResizeDirection;
	onPointerDown: (e: React.PointerEvent) => void;
}) {
	const posClass = {
		top: "-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize",
		bottom: "-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize",
		left: "top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize",
		right: "top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize",
	}[direction];

	return (
		<div
			className={`absolute h-3 w-3 rounded-full bg-white shadow-md ${posClass}`}
			onPointerDown={onPointerDown}
		/>
	);
}
