"use client";

import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import { Table } from "@zorgo/universal/schemas";
import useTableStore from "@zorgo/universal/store/TableStore";
import ToggleRow from "@/components/ToggleRow";
import { cn } from "@/lib/utils";

interface TablePropertiesPanelProps {
	table: Table | null;
	index: number | null;
	onDelete: () => void;
}

const inputClass =
	"w-full rounded-xl bg-lighterBg border-2 border-transparent px-4 py-3 text-white outline-none focus:border-faintWhite transition-colors text-sm";

const sectionClass =
	"flex flex-col gap-4 rounded-2xl border border-white/10 bg-darkerBg/40 p-5";

export function TablePropertiesPanel({ table, index, onDelete }: TablePropertiesPanelProps) {
	const updateTable = useTableStore((s) => s.updateTable);
	const tables = useTableStore((s) => s.tables);
	const [tableNumberError, setTableNumberError] = useState(false);

	if (!table || index === null) {
		return (
			<div className="flex flex-1 items-center justify-center">
				<p className="text-center text-sm text-white/25 select-none">
					Select a table to edit
				</p>
			</div>
		);
	}

	const commit = (updates: Partial<Table>) => updateTable(index, updates);

	const handleTableNumberBlur = (e: React.FocusEvent<HTMLInputElement>) => {
		const value = parseInt(e.target.value);
		if (isNaN(value) || value < 1) {
			e.target.value = String(table.table_number);
			return;
		}
		const taken = tables.some(
			(t) => t.table_number === value && t.table_number !== table.table_number,
		);
		if (taken) {
			e.target.value = String(table.table_number);
			setTableNumberError(true);
			setTimeout(() => setTableNumberError(false), 2000);
		} else {
			setTableNumberError(false);
			commit({ table_number: value });
		}
	};

	return (
		<div key={`${index}-${table.table_number}`} className="flex flex-col gap-3">
			{/* Appearance */}
			<section className={sectionClass}>
				<h3 className="text-xs font-semibold uppercase tracking-widest text-white/40">
					Appearance
				</h3>
				<div className="flex flex-col gap-2">
					<label className="text-sm font-medium text-white/60">Shape</label>
					<div className="flex rounded-xl border border-white/10 bg-primaryBg/40 p-1">
						{(["rect", "round"] as const).map((shape) => (
							<button
								key={shape}
								onClick={() => commit({ shape })}
								className={cn(
									"flex-1 rounded-full px-4 py-2 text-sm font-semibold capitalize transition-colors",
									table.shape === shape
										? "bg-white text-primaryBg shadow-lg"
										: "text-white/70 hover:bg-white/10 hover:text-white",
								)}
							>
								{shape === "rect" ? "Rectangle" : "Round"}
							</button>
						))}
					</div>
				</div>
				<div className="flex flex-col gap-2">
					<label className="text-sm font-medium text-white/60">Label</label>
					<input
						key={table.label}
						defaultValue={table.label ?? ""}
						placeholder={`Table ${table.table_number}`}
						onBlur={(e) => commit({ label: e.target.value || undefined })}
						className={inputClass}
					/>
				</div>
			</section>

			{/* Details */}
			<section className={sectionClass}>
				<h3 className="text-xs font-semibold uppercase tracking-widest text-white/40">
					Details
				</h3>
				<div className="flex flex-col gap-2">
					<label className="text-sm font-medium text-white/60">Capacity</label>
					<input
						key={table.capacity}
						type="number"
						min={1}
						defaultValue={table.capacity}
						onBlur={(e) => {
							const v = parseInt(e.target.value);
							if (!isNaN(v) && v >= 1) commit({ capacity: v });
							else e.target.value = String(table.capacity);
						}}
						className={inputClass}
					/>
				</div>
				<div className="flex flex-col gap-2">
					<div className="flex items-center justify-between">
						<label className="text-sm font-medium text-white/60">Table #</label>
						{tableNumberError && (
							<span className="text-xs text-red-400">Already taken</span>
						)}
					</div>
					<input
						key={table.table_number}
						type="number"
						min={1}
						defaultValue={table.table_number}
						onBlur={handleTableNumberBlur}
						className={cn(inputClass, tableNumberError && "border-red-500/60")}
					/>
				</div>
				<ToggleRow
					label="Reservable"
					checked={table.reservable}
					onChange={(v) => commit({ reservable: v })}
				/>
			</section>

			{/* Position & Scale */}
			<section className={sectionClass}>
				<h3 className="text-xs font-semibold uppercase tracking-widest text-white/40">
					Position & Scale
				</h3>
				<div className="grid grid-cols-2 gap-3">
					{(["x", "y", "w", "h"] as const).map((field) => (
						<div key={field} className="flex flex-col gap-1.5">
							<label className="text-xs font-medium uppercase text-white/40">
								{field}
							</label>
							<input
								key={table[field]}
								type="number"
								min={field === "w" || field === "h" ? 1 : undefined}
								defaultValue={table[field]}
								onBlur={(e) => {
									const v = parseInt(e.target.value);
									const isSize = field === "w" || field === "h";
									if (!isNaN(v) && (!isSize || v >= 1)) commit({ [field]: v });
									else e.target.value = String(table[field]);
								}}
								className={inputClass}
							/>
						</div>
					))}
				</div>
			</section>

			{/* Delete */}
			<button
				onClick={onDelete}
				className="flex w-full items-center justify-center gap-2 rounded-full border border-red-500/20 bg-red-500/10 py-3 text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/20"
			>
				<Trash2 className="h-4 w-4" />
				Delete Table
			</button>
		</div>
	);
}
