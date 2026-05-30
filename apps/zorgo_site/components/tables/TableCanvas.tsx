"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { LocationStore } from "@zorgo";
import useTableStore from "@zorgo/universal/store/TableStore";
import { TableCanvasCell } from "./TableCanvasCell";

const PIXELS_PER_UNIT = 80;
const GRID_SPACING = 20;

interface TableCanvasProps {
	selectedTableNumber: number | null;
	onSelect: (tableNumber: number | null) => void;
	placementMode: boolean;
	onPlaced: (tableNumber: number) => void;
	zoom: number;
}

export function TableCanvas({
	selectedTableNumber,
	onSelect,
	placementMode,
	onPlaced,
	zoom,
}: TableCanvasProps) {
	const tables = useTableStore((s) => s.tables);
	const createTable = useTableStore((s) => s.createTable);
	const locationId = LocationStore((s) => s.selectedLocation?.location_id);

	const [panX, setPanX] = useState(32);
	const [panY, setPanY] = useState(32);
	const [isPanning, setIsPanning] = useState(false);
	const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);

	const outerRef = useRef<HTMLDivElement>(null);
	const panRef = useRef<{ startX: number; startY: number; startPanX: number; startPanY: number } | null>(null);
	const currentPanRef = useRef({ x: 32, y: 32 });
	const pannedRef = useRef(false);

	useEffect(() => {
		setPanX(32);
		setPanY(32);
		currentPanRef.current = { x: 32, y: 32 };
	}, [locationId]);

	const screenToWorld = useCallback((screenX: number, screenY: number) => {
		if (!outerRef.current) return { x: 0, y: 0 };
		const rect = outerRef.current.getBoundingClientRect();
		return {
			x: (screenX - rect.left - currentPanRef.current.x) / (PIXELS_PER_UNIT * zoom),
			y: (screenY - rect.top - currentPanRef.current.y) / (PIXELS_PER_UNIT * zoom),
		};
	}, [zoom]);

	const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
		if (placementMode) return;
		e.currentTarget.setPointerCapture(e.pointerId);
		panRef.current = {
			startX: e.clientX,
			startY: e.clientY,
			startPanX: currentPanRef.current.x,
			startPanY: currentPanRef.current.y,
		};
		setIsPanning(true);
	}, [placementMode]);

	const handlePointerMove = useCallback((e: React.PointerEvent) => {
		if (placementMode) {
			const w = screenToWorld(e.clientX, e.clientY);
			setGhostPos({ x: Math.floor(w.x), y: Math.floor(w.y) });
			return;
		}
		if (!panRef.current) return;
		const dx = e.clientX - panRef.current.startX;
		const dy = e.clientY - panRef.current.startY;
		if (Math.hypot(dx, dy) > 4) pannedRef.current = true;
		const newX = panRef.current.startPanX + dx;
		const newY = panRef.current.startPanY + dy;
		currentPanRef.current = { x: newX, y: newY };
		setPanX(newX);
		setPanY(newY);
	}, [placementMode, screenToWorld]);

	const handlePointerUp = useCallback(() => {
		panRef.current = null;
		setIsPanning(false);
	}, []);

	const handlePointerLeave = useCallback(() => {
		panRef.current = null;
		setIsPanning(false);
		if (placementMode) setGhostPos(null);
	}, [placementMode]);

	const handleClick = useCallback((e: React.MouseEvent) => {
		if (!placementMode) {
			if (!pannedRef.current) onSelect(null);
			pannedRef.current = false;
			return;
		}
		if (!ghostPos || !locationId) return;
		const nextNumber = tables.length
			? Math.max(...tables.map((t) => t.table_number)) + 1
			: 1;
		createTable({
			location_id: locationId,
			table_number: nextNumber,
			label: undefined,
			capacity: 4,
			shape: "rect",
			reservable: true,
			x: ghostPos.x,
			y: ghostPos.y,
			w: 2,
			h: 2,
		});
		onPlaced(nextNumber);
	}, [placementMode, ghostPos, locationId, tables, createTable, onPlaced, onSelect]);

	const gridPx = GRID_SPACING * zoom;
	const gridOffsetX = ((panX % gridPx) + gridPx) % gridPx;
	const gridOffsetY = ((panY % gridPx) + gridPx) % gridPx;

	return (
		<div
			ref={outerRef}
			className="relative min-h-0 flex-1 overflow-hidden bg-darkerBg select-none"
			style={{
				backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.1) 1px, transparent 1px)",
				backgroundSize: `${gridPx}px ${gridPx}px`,
				backgroundPosition: `${gridOffsetX}px ${gridOffsetY}px`,
				cursor: placementMode ? "crosshair" : isPanning ? "grabbing" : "grab",
			}}
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={handlePointerUp}
			onPointerLeave={handlePointerLeave}
			onClick={handleClick}
		>
			<div
				className="absolute origin-top-left"
				style={{ transform: `translate(${panX}px, ${panY}px) scale(${zoom})` }}
			>
				{tables.map((table) => (
					<div
						key={table.table_number}
						className="absolute"
						style={{
							left: table.x * PIXELS_PER_UNIT,
							top: table.y * PIXELS_PER_UNIT,
							width: table.w * PIXELS_PER_UNIT,
							height: table.h * PIXELS_PER_UNIT,
						}}
					>
						<TableCanvasCell
							table={table}
							selected={selectedTableNumber === table.table_number}
							pixelsPerUnit={PIXELS_PER_UNIT}
							zoom={zoom}
							onSelect={() => onSelect(table.table_number)}
						/>
					</div>
				))}

				{placementMode && ghostPos && (
					<div
						className="pointer-events-none absolute rounded-xl border-2 border-dashed border-white/40 bg-white/10"
						style={{
							left: ghostPos.x * PIXELS_PER_UNIT,
							top: ghostPos.y * PIXELS_PER_UNIT,
							width: 2 * PIXELS_PER_UNIT,
							height: 2 * PIXELS_PER_UNIT,
						}}
					/>
				)}
			</div>

			{!tables.length && !placementMode && (
				<div className="pointer-events-none absolute inset-0 flex items-center justify-center">
					<p className="select-none text-sm font-medium text-white/25">
						Click "Add Table" to start building your floor plan
					</p>
				</div>
			)}
		</div>
	);
}
