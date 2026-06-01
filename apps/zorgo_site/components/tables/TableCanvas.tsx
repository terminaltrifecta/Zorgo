"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LocationStore } from "@zorgo";
import useTableStore from "@zorgo/universal/store/TableStore";
import { getTablesBoundingBox, computeFitViewport } from "@zorgo/universal/utils/tableLayout";
import { useCanvasGestures } from "@zorgo/universal/hooks/useCanvasGestures";
import { Table } from "@zorgo/universal/schemas";
import { TableBlock } from "@zorgo/universal/components/tables/TableBlock";
import { TableCanvasCell } from "./TableCanvasCell";

const PIXELS_PER_UNIT = 80;
const GRID_SPACING = 20;

interface TableCanvasProps {
	zoom: number;
	onZoomChange: (zoom: number) => void;
	selectedIndex: number | null;
	onSelect: (index: number | null) => void;
	placementMode: boolean;
	onPlaced: (index: number) => void;
}

export function TableCanvas({
	zoom,
	onZoomChange,
	selectedIndex,
	onSelect,
	placementMode,
	onPlaced,
}: TableCanvasProps) {
	const tables = useTableStore((s) => s.tables);
	const history = useTableStore((s) => s.history);
	const isLoading = useTableStore((s) => s.isLoading);
	const createTable = useTableStore((s) => s.createTable);
	const locationId = LocationStore((s) => s.selectedLocation?.location_id);

	const [pendingTable, setPendingTable] = useState<Table | null>(null);

	const { panX, panY, isPanning, outerRef, gestureHandlers, screenToWorld, setPan, consumeHasPanned } =
		useCanvasGestures({ zoom, onZoomChange, minZoom: 0.5, maxZoom: 1.5 });

	// Fit to tables once per location after loading completes
	const fittedLocationRef = useRef<number | undefined>(undefined);
	useEffect(() => {
		if (isLoading || !outerRef.current) return;
		if (fittedLocationRef.current === locationId) return;
		const rect = outerRef.current.getBoundingClientRect();
		if (!rect.width || !rect.height) return;
		fittedLocationRef.current = locationId;
		if (tables.length) {
			const bbox = getTablesBoundingBox(tables);
			const fit = computeFitViewport(bbox, rect.width, rect.height, PIXELS_PER_UNIT, { min: 0.5, max: 1.5 });
			setPan(
				rect.width / 2 - fit.centerX * PIXELS_PER_UNIT * fit.zoom,
				rect.height / 2 - fit.centerY * PIXELS_PER_UNIT * fit.zoom,
			);
			onZoomChange(fit.zoom);
		} else {
			setPan(rect.width / 2, rect.height / 2);
		}
	}, [locationId, isLoading, tables, setPan, onZoomChange]);

	const placementTemplate = useMemo(() => {
		if (selectedIndex !== null) return tables[selectedIndex];
		const lastCreatedNumber = history.findLast((e) => e.op === "create")?.table.table_number;
		return (
			tables.find((t) => t.table_number === lastCreatedNumber) ??
			({ w: 2, h: 2, capacity: 4, shape: "rect", reservable: true } as const)
		);
	}, [selectedIndex, tables, history]);

	const nextTableNumber = useMemo(
		() => (tables.length ? Math.max(...tables.map((t) => t.table_number)) + 1 : 1),
		[tables],
	);

	const handlePlacementMove = useCallback(
		(e: React.PointerEvent<HTMLDivElement>) => {
			const raw = screenToWorld(e.clientX, e.clientY);
			setPendingTable({
				...placementTemplate,
				x: Math.floor(raw.x / PIXELS_PER_UNIT),
				y: Math.floor(raw.y / PIXELS_PER_UNIT),
				table_number: nextTableNumber,
				location_id: locationId ?? 0,
				label: undefined,
			} as Table);
		},
		[screenToWorld, placementTemplate, nextTableNumber, locationId],
	);

	const handleClick = useCallback(
		(_: React.MouseEvent<HTMLDivElement>) => {
			if (!placementMode) {
				if (!consumeHasPanned()) onSelect(null);
				return;
			}
			if (!pendingTable || !locationId) return;
			createTable(pendingTable);

			if (outerRef.current) {
				const rect = outerRef.current.getBoundingClientRect();
				const snapX = pendingTable.x + pendingTable.w / 2;
				const snapY = pendingTable.y + pendingTable.h / 2;
				setPan(
					rect.width / 2 - snapX * PIXELS_PER_UNIT * zoom,
					rect.height / 2 - snapY * PIXELS_PER_UNIT * zoom,
				);
			}

			onPlaced(tables.length);
		},
		[placementMode, pendingTable, locationId, tables.length, createTable, onPlaced, onSelect, zoom, consumeHasPanned, setPan, outerRef],
	);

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
			onPointerDown={placementMode ? undefined : gestureHandlers.onPointerDown}
			onPointerMove={placementMode ? handlePlacementMove : gestureHandlers.onPointerMove}
			onPointerUp={placementMode ? undefined : gestureHandlers.onPointerUp}
			onPointerLeave={placementMode ? () => setPendingTable(null) : gestureHandlers.onPointerLeave}
			onClick={handleClick}
		>
			<div
				className="absolute origin-top-left"
				style={{ transform: `translate(${panX}px, ${panY}px) scale(${zoom})` }}
			>
				{tables.map((table, index) => (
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
							index={index}
							selected={selectedIndex === index}
							pixelsPerUnit={PIXELS_PER_UNIT}
							zoom={zoom}
							onSelect={() => onSelect(index)}
						/>
					</div>
				))}

				{placementMode && pendingTable && (
					<div
						className="pointer-events-none absolute opacity-50"
						style={{
							left: pendingTable.x * PIXELS_PER_UNIT,
							top: pendingTable.y * PIXELS_PER_UNIT,
							width: pendingTable.w * PIXELS_PER_UNIT,
							height: pendingTable.h * PIXELS_PER_UNIT,
						}}
					>
						<TableBlock table={pendingTable} className="border-2 border-dashed border-white/60" />
					</div>
				)}
			</div>

			{!tables.length && !placementMode && !isLoading && (
				<div className="pointer-events-none absolute inset-0 flex items-center justify-center">
					<p className="select-none text-sm font-medium text-white/25">
						Click "Add Table" to start building your floor plan
					</p>
				</div>
			)}
		</div>
	);
}
