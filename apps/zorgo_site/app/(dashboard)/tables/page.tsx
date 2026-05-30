"use client";

import React, { useEffect, useRef, useState } from "react";
import { Plus, X, Minus, LayoutGrid } from "lucide-react";
import { LocationStore } from "@zorgo";
import useTableStore from "@zorgo/universal/store/TableStore";
import { Location } from "@zorgo/universal/interfaces";
import { Table } from "@zorgo/universal/schemas";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
} from "@/components/ui/select";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogDescription,
} from "@/components/ui/dialog";
import { MapPin } from "lucide-react";
import { TableEditor } from "@/components/tables/TableEditor";

const stableStr = (tables: Table[]) =>
	JSON.stringify([...tables].sort((a, b) => a.table_number - b.table_number));

export default function TablesPage() {
	const locations = LocationStore((s) => s.locations);
	const selectedLocation = LocationStore((s) => s.selectedLocation);
	const setSelectedLocation = LocationStore((s) => s.setSelectedLocation);

	const tables = useTableStore((s) => s.tables);
	const initialize = useTableStore((s) => s.initialize);
	const saveLayout = useTableStore((s) => s.saveLayout);
	const editorView = useTableStore((s) => s.editorView);
	const setEditorView = useTableStore((s) => s.setEditorView);

	const zoom = editorView?.zoom ?? 1;

	const savedRef = useRef<string>("");
	const [isDirty, setIsDirty] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [pendingLocation, setPendingLocation] = useState<Location | null>(null);
	const [placementMode, setPlacementMode] = useState(false);

	const realLocations = locations.filter((l) => l.location_id !== 0);

	useEffect(() => {
		if (!selectedLocation) return;
		setPlacementMode(false);
		initialize().then(() => {
			savedRef.current = stableStr(useTableStore.getState().tables);
			setIsDirty(false);
		});
	}, [selectedLocation?.location_id]);

	useEffect(() => {
		setIsDirty(stableStr(tables) !== savedRef.current);
	}, [tables]);

	const handleLocationChange = (locationId: string) => {
		const loc = realLocations.find((l) => String(l.location_id) === locationId);
		if (!loc) return;
		if (isDirty) setPendingLocation(loc);
		else setSelectedLocation(loc);
	};

	const handleConfirmSwitch = () => {
		if (!pendingLocation) return;
		setSelectedLocation(pendingLocation);
		setPendingLocation(null);
	};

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

	const handleZoomOut = () => {
		if (!editorView) return;
		setEditorView({
			...editorView,
			zoom: Math.max(0.5, Math.round((zoom - 0.25) * 100) / 100),
		});
	};

	const handleZoomIn = () => {
		if (!editorView) return;
		setEditorView({
			...editorView,
			zoom: Math.min(1.5, Math.round((zoom + 0.25) * 100) / 100),
		});
	};

	return (
		<div className="flex h-full flex-col gap-4">
			{/* Toolbar */}
			<div className="flex flex-shrink-0 items-center gap-3">
				<LayoutGrid className="h-6 w-6 text-white/60" />
				<h1 className="text-2xl font-semibold tracking-tight text-white">
					Tables
				</h1>

				{/* Location selector */}
				<Select
					value={
						selectedLocation ? String(selectedLocation.location_id) : undefined
					}
					onValueChange={handleLocationChange}>
					<SelectTrigger className="ml-2 h-9 w-auto min-w-[140px] items-center gap-2 rounded-full border border-faintWhite bg-transparent px-3 text-sm font-medium text-white shadow-none focus:ring-0 focus:ring-offset-0 [&>svg:last-child]:hidden">
						<MapPin className="h-4 w-4 shrink-0 text-white/60" />
						<span className="truncate text-white/90">
							{selectedLocation?.name ?? "Location"}
						</span>
					</SelectTrigger>
					<SelectContent className="border-2 border-faintWhite bg-primaryBg text-white [&_svg]:text-white">
						{realLocations.map((loc) => (
							<SelectItem
								key={loc.location_id}
								value={String(loc.location_id)}
								className="cursor-pointer rounded-md py-2.5 text-white focus:bg-lighterBg focus:text-white data-[highlighted]:bg-lighterBg data-[highlighted]:text-white">
								{loc.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				<div className="ml-auto flex items-center gap-2">
					{/* Zoom controls */}
					<div className="flex items-center gap-1 rounded-full border border-faintWhite px-2 py-1.5">
						<button
							onClick={handleZoomOut}
							disabled={zoom <= 0.5}
							className="flex h-5 w-5 items-center justify-center rounded text-white/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-30">
							<Minus className="h-3 w-3" />
						</button>
						<span className="w-9 text-center text-xs font-medium text-white/60">
							{Math.round(zoom * 100)}%
						</span>
						<button
							onClick={handleZoomIn}
							disabled={zoom >= 1.5}
							className="flex h-5 w-5 items-center justify-center rounded text-white/60 hover:text-white disabled:cursor-not-allowed disabled:opacity-30">
							<Plus className="h-3 w-3" />
						</button>
					</div>

					{/* Add Table */}
					<button
						onClick={() => setPlacementMode((p) => !p)}
						className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all ${
							placementMode
								? "border border-faintWhite text-white/70 hover:text-white"
								: "bg-white text-primaryBg hover:opacity-90"
						}`}>
						{placementMode ? (
							<>
								<X className="h-4 w-4" />
								Cancel
							</>
						) : (
							<>
								<Plus className="h-4 w-4" />
								Add Table
							</>
						)}
					</button>
				</div>
			</div>

			<TableEditor
				placementMode={placementMode}
				onTogglePlacement={() => setPlacementMode((p) => !p)}
				isDirty={isDirty}
				isSaving={isSaving}
				onSave={handleSave}
				onDiscard={handleDiscard}
			/>

			{/* Location switch confirmation */}
			<Dialog
				open={!!pendingLocation}
				onOpenChange={(open) => !open && setPendingLocation(null)}>
				<DialogContent className="rounded-2xl border border-white/10 bg-primaryBg text-white shadow-xl">
					<DialogHeader>
						<DialogTitle className="text-xl font-bold">
							Unsaved changes
						</DialogTitle>
						<DialogDescription className="text-white/60">
							Switching locations will discard your unsaved changes to this
							floor plan.
						</DialogDescription>
					</DialogHeader>
					<div className="flex flex-col gap-2 pt-2">
						<button
							onClick={handleConfirmSwitch}
							className="w-full rounded-full bg-white py-3 text-base font-semibold text-primaryBg transition-opacity hover:opacity-90">
							Discard & switch
						</button>
						<button
							onClick={() => setPendingLocation(null)}
							className="w-full rounded-full border-2 border-faintWhite py-3 text-base font-semibold text-white/70 transition-colors hover:text-white">
							Keep editing
						</button>
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
}
