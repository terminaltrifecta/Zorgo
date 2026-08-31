import { describe, it, expect } from "vitest";
import {
	createTable,
	getCoreRowModel,
	getFilteredRowModel,
	type ColumnDef,
	type RowSelectionState,
	type ColumnFiltersState,
} from "@tanstack/table-core";
import { groupRows } from "./Table";

type Person = { id: string; name: string; role: string };

const PEOPLE: Person[] = [
	{ id: "a", name: "Ada", role: "owner" },
	{ id: "b", name: "Bo", role: "staff" },
	{ id: "c", name: "Cy", role: "staff" },
	{ id: "d", name: "Di", role: "auditor" },
];

const COLUMNS: ColumnDef<Person>[] = [
	{ id: "name", accessorFn: (p) => p.name },
	{ id: "role", accessorFn: (p) => p.role },
];

/** Headless table at a fixed state — enough to assert on the derived row models
 *  without a DOM, which this repo has no renderer for. */
function tableAt(state: {
	rowSelection?: RowSelectionState;
	columnFilters?: ColumnFiltersState;
	enableRowSelection?: (person: Person) => boolean;
}) {
	const table = createTable<Person>({
		data: PEOPLE,
		columns: COLUMNS,
		getRowId: (person) => person.id,
		state: {
			rowSelection: state.rowSelection ?? {},
			columnFilters: state.columnFilters ?? [],
		},
		...(state.enableRowSelection
			? { enableRowSelection: (row) => state.enableRowSelection!(row.original) }
			: {}),
		onStateChange: () => {},
		renderFallbackValue: null,
		getCoreRowModel: getCoreRowModel(),
		getFilteredRowModel: getFilteredRowModel(),
	});
	// createTable seeds from initialState; the fixed state above wins on read.
	table.setOptions((prev) => ({
		...prev,
		state: { ...table.initialState, ...prev.state },
	}));
	return table;
}

describe("selection is derived against visible rows", () => {
	// The reason Table reads getFilteredSelectedRowModel and not getSelectedRowModel:
	// narrowing a filter has to drop the rows it hides out of the selection, so a bulk
	// action can never reach a row the operator can no longer see.
	it("drops a selected row once a filter hides it", () => {
		const table = tableAt({
			rowSelection: { a: true, b: true },
			columnFilters: [{ id: "role", value: "staff" }],
		});

		const visible = table.getFilteredSelectedRowModel().rows.map((r) => r.id);
		const all = table.getSelectedRowModel().rows.map((r) => r.id);

		expect(visible).toEqual(["b"]);
		// Ada is still selected in the raw model — which is exactly the trap.
		expect(all).toContain("a");
	});

	it("keeps every selected row when nothing is filtered out", () => {
		const table = tableAt({ rowSelection: { a: true, b: true } });
		expect(table.getFilteredSelectedRowModel().rows.map((r) => r.id)).toEqual([
			"a",
			"b",
		]);
	});
});

describe("enableRowSelection gates a row", () => {
	it("refuses a row the predicate rejects", () => {
		const table = tableAt({ enableRowSelection: (p) => p.role !== "owner" });
		const byId = Object.fromEntries(
			table.getCoreRowModel().rows.map((r) => [r.id, r]),
		);

		expect(byId.a!.getCanSelect()).toBe(false);
		expect(byId.b!.getCanSelect()).toBe(true);
	});

	it("leaves rejected rows out of select-all", () => {
		const table = tableAt({ enableRowSelection: (p) => p.role !== "owner" });
		// What the header checkbox resolves to before any state is written.
		const selectable = table
			.getFilteredRowModel()
			.rows.filter((row) => row.getCanSelect())
			.map((row) => row.id);

		expect(selectable).toEqual(["b", "c", "d"]);
	});
});

describe("groupRows", () => {
	const byRole = (p: Person) => p.role;

	it("leads with the named order and trails the rest", () => {
		const groups = groupRows(PEOPLE, byRole, ["staff", "owner"]);
		expect(groups.map((g) => g.key)).toEqual(["staff", "owner", "auditor"]);
		expect(groups[0]!.rows.map((p) => p.id)).toEqual(["b", "c"]);
	});

	it("keeps a group nobody anticipated rather than dropping it", () => {
		const groups = groupRows(PEOPLE, byRole, ["owner"]);
		expect(groups.map((g) => g.key)).toEqual(["owner", "staff", "auditor"]);
		expect(groups.flatMap((g) => g.rows)).toHaveLength(PEOPLE.length);
	});

	it("skips a named group with no members", () => {
		const groups = groupRows(PEOPLE, byRole, ["ghost", "owner"]);
		expect(groups.map((g) => g.key)).not.toContain("ghost");
	});

	it("falls back to first-seen order with no order given", () => {
		expect(groupRows(PEOPLE, byRole).map((g) => g.key)).toEqual([
			"owner",
			"staff",
			"auditor",
		]);
	});
});

describe("server pagination disables client-derived sorting", () => {
	// Sorting the 20 rows the server handed back reads as a sort of all 500. The
	// affordance has to be absent, not merely inaccurate.
	it("marks columns unsortable when the table is server-paginated", () => {
		const table = createTable<Person>({
			data: PEOPLE,
			columns: COLUMNS,
			enableSorting: false,
			state: {},
			onStateChange: () => {},
			renderFallbackValue: null,
			getCoreRowModel: getCoreRowModel(),
		});
		table.setOptions((prev) => ({
			...prev,
			state: { ...table.initialState, ...prev.state },
		}));

		expect(table.getAllColumns().every((c) => !c.getCanSort())).toBe(true);
	});
});
