"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Save, Undo2, Redo2 } from "lucide-react";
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
}

export function TableEditor({
	placementMode,
	onTogglePlacement,
	isDirty,
	isSaving,
	onSave,
	onDiscard,
}: TableEditorProps) {
	const tables = useTableStore((s) => s.tables);
	const deleteTable = useTableStore((s) => s.deleteTable);
	const undo = useTableStore((s) => s.undo);
	const redo = useTableStore((s) => s.redo);
	const historyIndex = useTableStore((s) => s.historyIndex);
	const historyLength = useTableStore((s) => s.history.length);

	const canUndo = historyIndex >= 0;
	const canRedo = historyIndex < historyLength - 1;

	const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

	const selectedTable = selectedIndex !== null ? (tables[selectedIndex] ?? null) : null;

	// Clear selection if its index becomes out of bounds (e.g. after undo of a create)
	useEffect(() => {
		if (selectedIndex !== null && selectedIndex >= tables.length) {
			setSelectedIndex(null);
		}
	}, [tables.length, selectedIndex]);

	const handleSelect = useCallback((index: number | null) => {
		setSelectedIndex(index);
		if (index !== null && placementMode) onTogglePlacement();
	}, [placementMode, onTogglePlacement]);

	const handleDelete = useCallback(() => {
		if (selectedIndex === null) return;
		deleteTable(selectedIndex);
		setSelectedIndex(null);
	}, [selectedIndex, deleteTable]);

	const handlePlaced = useCallback((index: number) => {
		setSelectedIndex(index);
	}, []);

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (document.activeElement?.tagName === "INPUT") return;
			if (e.key === "Delete" || e.key === "Backspace") handleDelete();
			if (e.key === "Escape") {
				if (placementMode) onTogglePlacement();
				else setSelectedIndex(null);
			}
			if ((e.metaKey || e.ctrlKey) && e.key === "z") {
				e.preventDefault();
				if (e.shiftKey) redo();
				else undo();
			}
			if ((e.metaKey || e.ctrlKey) && e.key === "y") {
				e.preventDefault();
				redo();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [handleDelete, placementMode, onTogglePlacement, undo, redo]);

	return (
		<div className="flex min-h-0 flex-1 gap-4">
			<TableCanvas
				selectedIndex={selectedIndex}
				onSelect={handleSelect}
				placementMode={placementMode}
				onPlaced={handlePlaced}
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

				{/* Pinned footer */}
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
						onClick={onDiscard}
						disabled={!isDirty}
						className="rounded-full border border-faintWhite px-5 py-2.5 text-sm font-semibold text-white/70 transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
					>
						Discard
					</button>
					<button
						onClick={onSave}
						disabled={!isDirty || isSaving}
						className="flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-primaryBg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-30"
					>
						<Save className="h-4 w-4" />
						{isSaving ? "Saving…" : "Save"}
					</button>
				</div>
			</div>
		</div>
	);
}
