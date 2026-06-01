"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Plus, X, Minus, Save, Undo2, Redo2, LayoutGrid } from "lucide-react";
import { LocationStore } from "@zorgo";
import { Location } from "@zorgo/universal/interfaces";
import { Table } from "@zorgo/universal/schemas";
import useTableStore from "@zorgo/universal/store/TableStore";
import { LocationSelector } from "@/components/LocationSelector";
import { TableCanvas, PIXELS_PER_UNIT } from "@/components/tables/TableCanvas";
import { TablePropertiesPanel } from "@/components/tables/TablePropertiesPanel";
import { useEditorShortcuts } from "@/hooks/useEditorShortcuts";
import {
	getTablesBoundingBox,
	computeFitViewport,
} from "@zorgo/universal/utils/tableLayout";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
} from "@/components/ui/dialog";

const stableStr = (tables: Table[]) =>
	JSON.stringify([...tables].sort((a, b) => a.table_number - b.table_number));

export default function TablesPage() {
	const tables = useTableStore((s) => s.tables);
	const initialize = useTableStore((s) => s.initialize);
	const saveLayout = useTableStore((s) => s.saveLayout);
	const deleteTable = useTableStore((s) => s.deleteTable);
	const undo = useTableStore((s) => s.undo);
	const redo = useTableStore((s) => s.redo);
	const historyIndex = useTableStore((s) => s.historyIndex);
	const historyLength = useTableStore((s) => s.history.length);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const setSelectedLocation = LocationStore((s) => s.setSelectedLocation);

	const canUndo = historyIndex >= 0;
	const canRedo = historyIndex < historyLength - 1;

	const [zoom, setZoom] = useState(1);
	const [panX, setPanX] = useState(0);
	const [panY, setPanY] = useState(0);
	const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
	const [isDirty, setIsDirty] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [placementMode, setPlacementMode] = useState(false);
	const [pendingLocation, setPendingLocation] = useState<Location | null>(null);

	const savedRef = useRef<string>("");
	const [canvasWidth, setCanvasWidth] = useState(0);
	const [canvasHeight, setCanvasHeight] = useState(0);
	const snapToFit = useCallback(() => {
		if (!canvasWidth || !canvasHeight) return;
		const currentTables = useTableStore.getState().tables;
		if (currentTables.length) {
			const bbox = getTablesBoundingBox(currentTables);
			const fit = computeFitViewport(bbox, canvasWidth, canvasHeight, PIXELS_PER_UNIT, { min: 0.5, max: 1.5 });
			setPanX(canvasWidth / 2 - fit.centerX * PIXELS_PER_UNIT * fit.zoom);
			setPanY(canvasHeight / 2 - fit.centerY * PIXELS_PER_UNIT * fit.zoom);
			setZoom(fit.zoom);
		} else {
			setPanX(canvasWidth / 2);
			setPanY(canvasHeight / 2);
		}
	}, [canvasWidth, canvasHeight]);
	const selectedTable = selectedIndex !== null ? (tables[selectedIndex] ?? null) : null;

	useEffect(() => {
		if (!selectedLocation) return;
		setPlacementMode(false);
		setSelectedIndex(null);
		initialize().then(() => {
			savedRef.current = stableStr(useTableStore.getState().tables);
			setIsDirty(false);
			snapToFit();
		});
	}, [selectedLocation?.location_id]);

	useEffect(() => {
		setIsDirty(stableStr(tables) !== savedRef.current);
	}, [tables]);

	// Clear selection if its index becomes out of bounds (e.g. after undo of a create)
	useEffect(() => {
		if (selectedIndex !== null && selectedIndex >= tables.length) setSelectedIndex(null);
	}, [tables.length, selectedIndex]);

	const handleDelete = useCallback(() => {
		if (selectedIndex === null) return;
		deleteTable(selectedIndex);
		setSelectedIndex(null);
	}, [selectedIndex, deleteTable]);

	useEditorShortcuts({
		onDelete: handleDelete,
		onEscape: () => {
			if (placementMode) setPlacementMode(false);
			else setSelectedIndex(null);
		},
		onUndo: undo,
		onRedo: redo,
	});

	const handleSelect = useCallback((index: number | null) => {
		setSelectedIndex(index);
		if (index !== null && placementMode) setPlacementMode(false);
	}, [placementMode]);

	const handleSave = async () => {
		setIsSaving(true);
		try {
			await saveLayout();
			savedRef.current = stableStr(useTableStore.getState().tables);
			setIsDirty(false);
		} finally {
			setIsSaving(false);
		}
	};

	const handleDiscard = async () => {
		await initialize();
		savedRef.current = stableStr(useTableStore.getState().tables);
		setIsDirty(false);
	};

	const handleLocationChange = useCallback((loc: Location) => {
		if (isDirty) setPendingLocation(loc);
		else setSelectedLocation(loc);
	}, [isDirty, setSelectedLocation]);

	const handleConfirmSwitch = () => {
		if (!pendingLocation) return;
		setSelectedLocation(pendingLocation);
		setPendingLocation(null);
	};

	return (
		<div className="flex h-full flex-col gap-4">
			{/* Toolbar */}
			<div className="flex flex-shrink-0 items-center gap-3">
				<LayoutGrid className="h-6 w-6 text-white/60" />
				<h1 className="text-2xl font-semibold tracking-tight text-white">Tables</h1>

				<div className="ml-2 w-40">
					<LocationSelector isExpanded onChange={handleLocationChange} />
				</div>

				<div className="ml-auto flex items-center gap-2">
					<div className="flex items-center gap-1 rounded-full border border-faintWhite px-2 py-1.5">
						<button
							onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}
							disabled={zoom <= 0.5}
							className="flex h-5 w-5 items-center justify-center rounded text-white/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
						>
							<Minus className="h-3 w-3" />
						</button>
						<span className="w-9 text-center text-xs font-medium text-white/60">
							{Math.round(zoom * 100)}%
						</span>
						<button
							onClick={() => setZoom((z) => Math.min(1.5, Math.round((z + 0.25) * 100) / 100))}
							disabled={zoom >= 1.5}
							className="flex h-5 w-5 items-center justify-center rounded text-white/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
						>
							<Plus className="h-3 w-3" />
						</button>
					</div>

					<button
						onClick={snapToFit}
						title="Snap to fit"
						className="flex h-8 w-8 items-center justify-center rounded-full border border-faintWhite text-white/60 hover:text-white"
					>
						<LayoutGrid className="h-4 w-4" />
					</button>

					<button
						onClick={() => setPlacementMode((p) => !p)}
						className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all ${
							placementMode
								? "border border-faintWhite text-white/70 hover:text-white"
								: "bg-white text-primaryBg hover:opacity-90"
						}`}
					>
						{placementMode ? (
							<><X className="h-4 w-4" />Cancel</>
						) : (
							<><Plus className="h-4 w-4" />Add Table</>
						)}
					</button>
				</div>
			</div>

			{/* Editor */}
			<div className="flex min-h-0 flex-1 gap-4">
				<TableCanvas
					panX={panX}
					panY={panY}
					onPanChange={(x, y) => { setPanX(x); setPanY(y); }}
					zoom={zoom}
					onZoomChange={setZoom}
					selectedIndex={selectedIndex}
					onSelect={handleSelect}
					placementMode={placementMode}
					onPlaced={setSelectedIndex}
					onResize={(w, h) => { setCanvasWidth(w); setCanvasHeight(h); }}
				/>

				{/* Right panel */}
				<div className="flex w-[280px] shrink-0 flex-col min-h-0 max-h-full">
					<div className="flex flex-1 min-h-0 flex-col overflow-y-auto">
						<TablePropertiesPanel
							table={selectedTable}
							index={selectedIndex}
							onDelete={handleDelete}
						/>
					</div>

					<div className="flex flex-col gap-2 border-t border-white/10 pt-3 shrink-0">
						<div className="flex items-center justify-between">
							{isDirty
								? <span className="text-xs text-white/40">Unsaved changes</span>
								: <span />
							}
							<div className="flex gap-1">
								<button
									onClick={undo}
									disabled={!canUndo}
									title="Undo (⌘Z)"
									className="flex h-7 w-7 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
								>
									<Undo2 className="h-4 w-4" />
								</button>
								<button
									onClick={redo}
									disabled={!canRedo}
									title="Redo (⌘⇧Z)"
									className="flex h-7 w-7 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
								>
									<Redo2 className="h-4 w-4" />
								</button>
							</div>
						</div>
						<button
							onClick={handleDiscard}
							disabled={!isDirty}
							className="rounded-full border border-faintWhite px-5 py-2.5 text-sm font-semibold text-white/70 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
						>
							Discard
						</button>
						<button
							onClick={handleSave}
							disabled={!isDirty || isSaving}
							className="flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-primaryBg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
						>
							<Save className="h-4 w-4" />
							{isSaving ? "Saving…" : "Save"}
						</button>
					</div>
				</div>
			</div>

			{/* Location switch confirmation */}
			<Dialog open={!!pendingLocation} onOpenChange={(open) => !open && setPendingLocation(null)}>
				<DialogContent className="rounded-2xl border border-white/10 bg-primaryBg text-white shadow-xl">
					<DialogHeader>
						<DialogTitle className="text-xl font-bold">Unsaved changes</DialogTitle>
						<DialogDescription className="text-white/60">
							Switching locations will discard your unsaved changes to this floor plan.
						</DialogDescription>
					</DialogHeader>
					<div className="flex flex-col gap-2 pt-2">
						<button
							onClick={handleConfirmSwitch}
							className="w-full rounded-full bg-white py-3 text-base font-semibold text-primaryBg transition-opacity hover:opacity-90"
						>
							Discard & switch
						</button>
						<button
							onClick={() => setPendingLocation(null)}
							className="w-full rounded-full border-2 border-faintWhite py-3 text-base font-semibold text-white/70 transition-colors hover:text-white"
						>
							Keep editing
						</button>
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
}
