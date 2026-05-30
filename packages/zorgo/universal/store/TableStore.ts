import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { supabase } from "../utils/supabase";
import { TableSchema, Table } from "../schemas";
import { useLocationStore } from "./LocationStore";

function getLocationId(): number {
	const locationId = useLocationStore.getState().selectedLocation?.location_id;
	if (!locationId) throw new Error("No location selected");
	return locationId;
}

interface TableState {
	tables: Table[];
	isLoading: boolean;

	/** Initializes the table store by fetching the tables for the current location */
	initialize: () => Promise<void>;

	/** Diffs local tables against the database and applies inserts, updates, and deletes. */
	saveLayout: () => Promise<void>;

	/** Adds a table to local state only. Call saveLayout() to persist. */
	createTable: (table: Table) => void;

	/** Updates a table in local state only. Call saveLayout() to persist. */
	updateTable: (table: Table) => void;

	/** Removes a table from local state only. Call saveLayout() to persist. */
	deleteTable: (tableNumber: number) => void;
}

const useTableStore = create<TableState>()(
	devtools(
		immer((set, get) => ({
			tables: [],
			isLoading: false,

			initialize: async () => {
				const locationId = getLocationId();
				set({ isLoading: true });

				const tables = await getTables(locationId);

				set({ tables, isLoading: false });
			},

			saveLayout: async () => {
				const locationId = getLocationId();

				const local_tables = TableSchema.array().parse(get().tables); // drop any non-Table properties
				const remote_tables = await getTables(locationId);

				const deleted = remote_tables.filter(
					(t) =>
						local_tables.map((t) => t.table_number).includes(t.table_number) ===
						false, // if the table is NOT in the local state, it should be deleted
				);

				const upserted = local_tables.filter((t) => {
					const prev = remote_tables.find(
						(r) => r.table_number === t.table_number,
					);
					return !prev || JSON.stringify(prev) !== JSON.stringify(t);
				});

				if (deleted.length) {
					const { error } = await supabase
						.from("location_tables")
						.delete()
						.in(
							"table_number",
							deleted.map((t) => t.table_number),
						)
						.eq("location_id", locationId);
					if (error) throw error;
				}

				if (upserted.length) {
					const { error } = await supabase
						.from("location_tables")
						.upsert(upserted, { onConflict: "location_id,table_number" });

					if (error) throw error;
				}
			},

			createTable: (table: Table) => {
				set((state) => {
					state.tables.push(table);
				});
			},

			updateTable: (table: Table) => {
				set((state) => {
					const index = state.tables.findIndex(
						(t) => t.table_number === table.table_number,
					);
					if (index !== -1) {
						state.tables[index] = table;
					}
				});
			},

			deleteTable: (tableNumber: number) => {
				set((state) => {
					state.tables = state.tables.filter(
						(t) => t.table_number !== tableNumber,
					);
				});
			},
		})),
		{ name: "TableStore" },
	),
);

/**
 * Private function used to fetch tables for a given location
 * @param locationId
 * @returns
 */
async function getTables(locationId: number): Promise<Table[]> {
	const { data, error } = await supabase
		.from("location_tables")
		.select("*")
		.eq("location_id", locationId);

	if (error) throw error;

	console.log("data", JSON.stringify(data, null, 2))
	console.log("one entry", JSON.stringify(data[0], null, 2))

	const tables = TableSchema.array().parse(data);

	return tables;
}

export default useTableStore;
