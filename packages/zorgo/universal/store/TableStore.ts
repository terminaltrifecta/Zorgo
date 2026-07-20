import { create, type StoreApi, type UseBoundStore } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { supabase } from "../utils/supabase";
import { TableSchema, Table } from "../schemas";
import { useLocationStore } from "./LocationStore";
import { EditorView } from "../interfaces";
import { getTablesBoundingBox } from "../utils/tableLayout";

function getLocationId(): number {
	const locationId = useLocationStore.getState().selectedLocation?.location_id;
	if (!locationId) throw new Error("No location selected");
	return locationId;
}

type TableHistoryEntry =
	| { op: "create"; table: Table }
	| { op: "update"; before: Table; after: Table }
	| { op: "delete"; table: Table };

interface TableState {
	tables: Table[];
	isLoading: boolean;
	history: TableHistoryEntry[];
	historyIndex: number;
	editorView: EditorView | null;

	initialize: () => Promise<void>;
	saveLayout: () => Promise<void>;
	createTable: (table: Table) => void;
	/** Update a table by its current array index. */
	updateTable: (index: number, updates: Partial<Table>) => void;
	/** Delete a table by its current array index. */
	deleteTable: (index: number) => void;
	undo: () => void;
	redo: () => void;
	setEditorView: (view: EditorView) => void;
}

const useTableStore: UseBoundStore<StoreApi<TableState>> = create<TableState>()(
	devtools(
		immer((set, get) => ({
			tables: [],
			isLoading: false,
			history: [],
			historyIndex: -1,
			editorView: null,

			initialize: async () => {
				const locationId = getLocationId();
				set({ isLoading: true });
				const tables = await getTables(locationId);
				const center = tables.length
					? (() => { const b = getTablesBoundingBox(tables); return { centerX: b.minX + b.width / 2, centerY: b.minY + b.height / 2 }; })()
					: { centerX: 0, centerY: 0 };
				set({ tables, isLoading: false, history: [], historyIndex: -1, editorView: { zoom: 1, ...center } });
			},

			saveLayout: async () => {
				const locationId = getLocationId();
				const local_tables = TableSchema.array().parse(get().tables);
				const remote_tables = await getTables(locationId);

				const deleted = remote_tables.filter(
					(t) => !local_tables.some((l) => l.table_number === t.table_number),
				);
				const upserted = local_tables.filter((t) => {
					const prev = remote_tables.find((r) => r.table_number === t.table_number);
					return !prev || JSON.stringify(prev) !== JSON.stringify(t);
				});

				if (deleted.length) {
					const { error } = await supabase
						.from("location_tables")
						.delete()
						.in("table_number", deleted.map((t) => t.table_number))
						.eq("location_id", locationId);
					if (error) throw error;
				}
				if (upserted.length) {
					const { error } = await supabase
						.from("location_tables")
						.upsert(upserted, { onConflict: "location_id,table_number" });
					if (error) throw error;
				}

				set({ history: [], historyIndex: -1 });
			},

			createTable: (table: Table) => {
				set((state) => {
					state.history = state.history.slice(0, state.historyIndex + 1);
					state.history.push({ op: "create", table });
					state.historyIndex++;
					state.tables.push(table);
				});
			},

			updateTable: (index: number, updates: Partial<Table>) => {
				set((state) => {
					if (!state.tables[index]) return;
					const before = { ...state.tables[index] } as Table;
					const after = { ...before, ...updates } as Table;
					state.history = state.history.slice(0, state.historyIndex + 1);
					state.history.push({ op: "update", before, after });
					state.historyIndex++;
					state.tables[index] = after;
				});
			},

			deleteTable: (index: number) => {
				set((state) => {
					if (!state.tables[index]) return;
					state.history = state.history.slice(0, state.historyIndex + 1);
					state.history.push({ op: "delete", table: { ...state.tables[index] } as Table });
					state.historyIndex++;
					state.tables.splice(index, 1);
				});
			},

			undo: () => {
				const { history, historyIndex } = get();
				if (historyIndex < 0) return;
				const entry = history[historyIndex];
				if (!entry) return;
				set((state) => {
					state.historyIndex--;
					if (entry.op === "create") {
						state.tables = state.tables.filter(
							(t) => t.table_number !== entry.table.table_number,
						);
					} else if (entry.op === "update") {
						// Locate by after.table_number — handles renames correctly
						const i = state.tables.findIndex(
							(t) => t.table_number === entry.after.table_number,
						);
						if (i !== -1) state.tables[i] = entry.before;
					} else {
						state.tables.push(entry.table);
					}
				});
			},

			redo: () => {
				const { history, historyIndex } = get();
				if (historyIndex >= history.length - 1) return;
				const entry = history[historyIndex + 1];
				if (!entry) return;
				set((state) => {
					state.historyIndex++;
					if (entry.op === "create") {
						state.tables.push(entry.table);
					} else if (entry.op === "update") {
						// Locate by before.table_number — handles renames correctly
						const i = state.tables.findIndex(
							(t) => t.table_number === entry.before.table_number,
						);
						if (i !== -1) state.tables[i] = entry.after;
					} else {
						state.tables = state.tables.filter(
							(t) => t.table_number !== entry.table.table_number,
						);
					}
				});
			},

			setEditorView: (view: EditorView) => {
				set({ editorView: view });
			},
		})),
		{ name: "TableStore" },
	),
);

async function getTables(locationId: number): Promise<Table[]> {
	const { data, error } = await supabase
		.from("location_tables")
		.select("*")
		.eq("location_id", locationId);
	if (error) throw error;
	return TableSchema.array().parse(data);
}

export default useTableStore;
