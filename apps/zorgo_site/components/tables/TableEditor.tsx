"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Save } from "lucide-react";
import useTableStore from "@zorgo/universal/store/TableStore";
import { TableCanvas } from "./TableCanvas";
import { TablePropertiesPanel } from "./TablePropertiesPanel";

interface TableEditorProps {
	placementMode: boolean;
	onTogglePlacement: () => void;
	isDirty: boolean;
	isSaving: boolean;
	onSave: () => void;
	onDiscard: () => void;
	zoom: number;
}

export function TableEditor({
	placementMode,
	onTogglePlacement,
	isDirty,
	isSaving,
	onSave,
	onDiscard,
	zoom,
}: TableEditorProps) {
	const deleteTable = useTableStore((s) => s.deleteTable);
	const tables = useTableStore((s) => s.tables);

	const [selectedTableNumber, setSelectedTableNumber] = useState<number | null>(null);

	const selectedTable =
		selectedTableNumber !== null
			? (tables.find((t) => t.table_number === selectedTableNumber) ?? null)
			: null;

	const handleSelect = useCallback((tableNumber: number | null) => {
		setSelectedTableNumber(tableNumber);
		if (tableNumber !== null && placementMode) onTogglePlacement();
	}, [placementMode, onTogglePlacement]);

	const handleDelete = useCallback(() => {
		if (selectedTableNumber === null) return;
		deleteTable(selectedTableNumber);
		setSelectedTableNumber(null);
	}, [selectedTableNumber, deleteTable]);

	const handlePlaced = useCallback((tableNumber: number) => {
		setSelectedTableNumber(tableNumber);
	}, []);

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (document.activeElement?.tagName === "INPUT") return;
			if (e.key === "Delete" || e.key === "Backspace") handleDelete();
			if (e.key === "Escape") {
				if (placementMode) onTogglePlacement();
				else setSelectedTableNumber(null);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [handleDelete, placementMode, onTogglePlacement]);

	return (
		<div className="flex min-h-0 flex-1 gap-4">
			<TableCanvas
				selectedTableNumber={selectedTableNumber}
				onSelect={handleSelect}
				placementMode={placementMode}
				onPlaced={handlePlaced}
				zoom={zoom}
			/>

			{/* Right panel */}
			<div className="flex w-[280px] shrink-0 flex-col min-h-0">
				{/* Scrollable properties */}
				<div className="flex flex-1 min-h-0 flex-col overflow-y-auto">
					<TablePropertiesPanel table={selectedTable} onDelete={handleDelete} />
				</div>

				{/* Pinned save/discard footer */}
				<div className="flex flex-col gap-2 border-t border-white/10 pt-3 shrink-0">
					{isDirty && (
						<span className="text-center text-xs text-white/40">Unsaved changes</span>
					)}
					<button
						onClick={onDiscard}
						disabled={!isDirty}
						className="rounded-lg border border-faintWhite px-4 py-2 text-sm font-semibold text-white/70 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
					>
						Discard
					</button>
					<button
						onClick={onSave}
						disabled={!isDirty || isSaving}
						className="flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-primaryBg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
					>
						<Save className="h-4 w-4" />
						{isSaving ? "Saving…" : "Save"}
					</button>
				</div>
			</div>
		</div>
	);
}
