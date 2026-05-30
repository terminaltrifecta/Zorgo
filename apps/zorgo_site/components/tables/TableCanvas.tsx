"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LocationStore } from "@zorgo";
import useTableStore from "@zorgo/universal/store/TableStore";
import {
	getTablesBoundingBox,
	computeFitViewport,
} from "@zorgo/universal/utils/tableLayout";
import { Table } from "@zorgo/universal/schemas";
import { TableBlock } from "@zorgo/universal/components/tables/TableBlock";
import { TableCanvasCell } from "./TableCanvasCell";

const PIXELS_PER_UNIT = 80;
const GRID_SPACING = 20;

interface TableCanvasProps {
	selectedIndex: number | null;
	onSelect: (index: number | null) => void;
	placementMode: boolean;
	onPlaced: (index: number) => void;
}

export function TableCanvas({
	selectedIndex,
	onSelect,
	placementMode,
	onPlaced,
}: TableCanvasProps) {
	const tables = useTableStore((s) => s.tables);
	const history = useTableStore((s) => s.history);
	const isLoading = useTableStore((s) => s.isLoading);
	const createTable = useTableStore((s) => s.createTable);
	const editorView = useTableStore((s) => s.editorView);
	const setEditorView = useTableStore((s) => s.setEditorView);
	const locationId = LocationStore((s) => s.selectedLocation?.location_id);

	const zoom = editorView?.zoom ?? 1;

	// The template a new table inherits from: selected table > last created > defaults
	const placementTemplate = useMemo(() => {
		if (selectedIndex !== null) return tables[selectedIndex];
		const lastCreatedNumber = history.findLast((e) => e.op === "create")?.table.table_number;
		return (
			tables.find((t) => t.table_number === lastCreatedNumber) ??
			{ w: 2, h: 2, capacity: 4, shape: "rect" as const, reservable: true }
		);
	}, [selectedIndex, tables, history]);

	const nextTableNumber = useMemo(
		() => (tables.length ? Math.max(...tables.map((t) => t.table_number)) + 1 : 1),
		[tables],
	);

	const [panX, setPanX] = useState(32);
	const [panY, setPanY] = useState(32);
	const [isPanning, setIsPanning] = useState(false);
	const [pendingTable, setPendingTable] = useState<Table | null>(null);

	const outerRef = useRef<HTMLDivElement>(null);
	const panRef = useRef<{
		startX: number;
		startY: number;
		startPanX: number;
		startPanY: number;
	} | null>(null);
	const currentPanRef = useRef({ x: 32, y: 32 });
	const pannedRef = useRef(false);
	const initializedLocationRef = useRef<number | null>(null);

	// Compute EditorView and snap pan when tables finish loading for a new location
	useEffect(() => {
		if (editorView !== null || isLoading || !outerRef.current) return;
		const rect = outerRef.current.getBoundingClientRect();
		if (!rect.width || !rect.height) return;

		let view = { zoom: 1, centerX: 0, centerY: 0 };
		if (tables.length) {
			const bbox = getTablesBoundingBox(tables);
			view = computeFitViewport(bbox, rect.width, rect.height, PIXELS_PER_UNIT, {
				min: 0.5,
				max: 1.5,
			});
		}

		const newPanX = rect.width / 2 - view.centerX * PIXELS_PER_UNIT * view.zoom;
		const newPanY = rect.height / 2 - view.centerY * PIXELS_PER_UNIT * view.zoom;
		setPanX(newPanX);
		setPanY(newPanY);
		currentPanRef.current = { x: newPanX, y: newPanY };
		initializedLocationRef.current = locationId ?? null;
		setEditorView(view);
	}, [editorView, tables, isLoading, locationId, setEditorView]);

	// Wheel pinch zoom — zooms toward cursor position
	useEffect(() => {
		const el = outerRef.current;
		if (!el) return;
		const onWheel = (e: WheelEvent) => {
			if (!e.ctrlKey) return;
			e.preventDefault();
			if (!editorView) return;
			const newZoom = Math.max(0.5, Math.min(1.5, editorView.zoom - e.deltaY * 0.005));
			const rect = el.getBoundingClientRect();
			const cursorX = e.clientX - rect.left;
			const cursorY = e.clientY - rect.top;
			const ratio = newZoom / editorView.zoom;
			const newPanX = cursorX - (cursorX - currentPanRef.current.x) * ratio;
			const newPanY = cursorY - (cursorY - currentPanRef.current.y) * ratio;
			setPanX(newPanX);
			setPanY(newPanY);
			currentPanRef.current = { x: newPanX, y: newPanY };
			setEditorView({ ...editorView, zoom: newZoom });
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => el.removeEventListener("wheel", onWheel);
	}, [editorView, setEditorView]);

	const screenToWorld = useCallback(
		(screenX: number, screenY: number) => {
			if (!outerRef.current) return { x: 0, y: 0 };
			const rect = outerRef.current.getBoundingClientRect();
			return {
				x: (screenX - rect.left - currentPanRef.current.x) / (PIXELS_PER_UNIT * zoom),
				y: (screenY - rect.top - currentPanRef.current.y) / (PIXELS_PER_UNIT * zoom),
			};
		},
		[zoom],
	);

	const handlePointerDown = useCallback(
		(e: React.PointerEvent<HTMLDivElement>) => {
			if (placementMode) return;
			e.currentTarget.setPointerCapture(e.pointerId);
			panRef.current = {
				startX: e.clientX,
				startY: e.clientY,
				startPanX: currentPanRef.current.x,
				startPanY: currentPanRef.current.y,
			};
			setIsPanning(true);
		},
		[placementMode],
	);

	const handlePointerMove = useCallback(
		(e: React.PointerEvent) => {
			if (placementMode) {
				const w = screenToWorld(e.clientX, e.clientY);
				setPendingTable({
					...placementTemplate,
					x: Math.floor(w.x),
					y: Math.floor(w.y),
					table_number: nextTableNumber,
					location_id: locationId ?? 0,
					label: undefined,
				} as Table);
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
		},
		[placementMode, screenToWorld, placementTemplate, nextTableNumber, locationId],
	);

	const handlePointerUp = useCallback(() => {
		panRef.current = null;
		setIsPanning(false);
	}, []);

	const handlePointerLeave = useCallback(() => {
		panRef.current = null;
		setIsPanning(false);
		if (placementMode) setPendingTable(null);
	}, [placementMode]);

	const handleClick = useCallback(
		(_e: React.MouseEvent) => {
			if (!placementMode) {
				if (!pannedRef.current) onSelect(null);
				pannedRef.current = false;
				return;
			}
			if (!pendingTable || !locationId) return;

			createTable(pendingTable);

			// Snap camera to center on the new table
			if (outerRef.current) {
				const rect = outerRef.current.getBoundingClientRect();
				const snapX = pendingTable.x + pendingTable.w / 2;
				const snapY = pendingTable.y + pendingTable.h / 2;
				const newPanX = rect.width / 2 - snapX * PIXELS_PER_UNIT * zoom;
				const newPanY = rect.height / 2 - snapY * PIXELS_PER_UNIT * zoom;
				setPanX(newPanX);
				setPanY(newPanY);
				currentPanRef.current = { x: newPanX, y: newPanY };
			}

			onPlaced(tables.length);
		},
		[placementMode, pendingTable, locationId, tables.length, createTable, onPlaced, onSelect, zoom],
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
