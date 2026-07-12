"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getFilteredRowModel,
    createColumnHelper,
    flexRender,
    type SortingState,
    type ColumnFiltersState,
    type RowSelectionState,
} from "@tanstack/react-table";
import { StatsUpSquare, WarningTriangle, RefreshDouble, Trash, Check } from "iconoir-react";
import { apiFetch } from "@zorgo/universal/utils/api";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { FilterBar } from "@/components/filter";
import { SlideOver } from "@/components/SlideOver";
import { useFilterStore } from "@/store/FilterStore";
import FranchiseSalesStore from "@zorgo/universal/store/FranchiseSalesStore";
import { PIPELINE_STAGES, type Lead, type PipelineStage } from "@zorgo";
import { valueToColor } from "@zorgo/universal/utils/misc";
import { EditableCell } from "./components/EditableCell";
import { LeadPanel } from "./components/LeadPanel";
import type { PlaceSelection } from "./components/PlacesAutocomplete";
import ToastStore from "@/store/ToastStore";

const PlacesAutocomplete = dynamic(
    () => import("./components/PlacesAutocomplete").then((m) => m.PlacesAutocomplete),
    { ssr: false }
);

// ─── Types ────────────────────────────────────────────────────────────────────

type PortalUser = { user_id: string; portal_role: string; name: string | null; email: string | null; avatar_url: string | null };

// ─── Constants ────────────────────────────────────────────────────────────────

const STAGE_COLORS: Record<PipelineStage, string> = {
    new: "#94a3b8",
    contacted: "#60a5fa",
    demoing: "#f59e0b",
    won: "#4ade80",
    lost: "#f87171",
};

const stageOptions = PIPELINE_STAGES.map((s) => ({
    value: s,
    label: s[0]?.toUpperCase() + s.slice(1),
    color: STAGE_COLORS[s],
}));

const RUN_STATUS_ORDER: Record<string, number> = {
    processing: 0,
    queued: 1,
    failed: 2,
    completed: 3,
};

// ─── Column helper ────────────────────────────────────────────────────────────

const columnHelper = createColumnHelper<Lead>();

// ─── Run status indicator ─────────────────────────────────────────────────────

function RunStatusIcon({ status }: { status: Lead["run_status"] }) {
    if (status === "failed") {
        return <WarningTriangle className="w-4 h-4 text-red-400 shrink-0" />;
    }
    if (status === "queued") {
        return <span className="w-4 h-4 rounded-full border-2 border-white/20 shrink-0" />;
    }
    if (status === "processing") {
        return (
            <span className="w-4 h-4 rounded-full border-2 border-blue-400/40 border-t-blue-400 animate-spin shrink-0" />
        );
    }
    return null;
}

// ─── Checkbox ─────────────────────────────────────────────────────────────────

function Checkbox({ checked, indeterminate, onToggle }: { checked: boolean; indeterminate?: boolean; onToggle: () => void }) {
    return (
        <button
            onClick={(e) => { e.stopPropagation(); onToggle(); }}
            className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center transition-colors ${
                checked ? "bg-white border-white" : indeterminate ? "bg-white/30 border-white/50" : "border-white/20 hover:border-white/50"
            }`}
        >
            {checked && <Check className="w-2.5 h-2.5 text-black" />}
            {!checked && indeterminate && <span className="w-2 h-px bg-black rounded-full" />}
        </button>
    );
}

// ─── Action button ────────────────────────────────────────────────────────────

function ActionBtn({ icon: Icon, label, onClick }: { icon: React.ElementType; label: string; onClick: (e: React.MouseEvent) => void }) {
    return (
        <button
            title={label}
            onClick={onClick}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-white/50 hover:text-white hover:bg-white/10 transition-colors"
        >
            <Icon className="w-3 h-3" />
        </button>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SalesPage() {
    const leads = FranchiseSalesStore((s) => s.leads);
    const recordsLoading = FranchiseSalesStore((s) => s.recordsLoading);
    const total = FranchiseSalesStore((s) => s.total);
    const page = FranchiseSalesStore((s) => s.page);
    const pageSize = FranchiseSalesStore((s) => s.pageSize);
    const pages = Math.ceil(total / pageSize);

    const values = useFilterStore((s) => s.values);

    const [portalUsers, setPortalUsers] = useState<PortalUser[]>([]);
    const [selectedPlace, setSelectedPlace] = useState<PlaceSelection | null>(null);
    const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
    const [sorting, setSorting] = useState<SortingState>([{ id: "name", desc: false }]);
    const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
    const [resetKey, setResetKey] = useState(0);

    const leadList = useMemo(() => Object.values(leads), [leads]);

    const repOptions = useMemo(
        () => portalUsers.map((u) => ({
            value: u.user_id,
            label: u.name ?? u.email ?? u.user_id.slice(0, 8),
            avatarUrl: u.avatar_url,
            sublabel: u.portal_role,
        })),
        [portalUsers]
    );

    const columnFilters = useMemo<ColumnFiltersState>(() => {
        const filters: ColumnFiltersState = [];
        if (values.pipeline_stage) filters.push({ id: "pipeline_stage", value: values.pipeline_stage });
        if (values.assigned_rep) filters.push({ id: "assigned_rep", value: values.assigned_rep });
        return filters;
    }, [values.pipeline_stage, values.assigned_rep]);

    useEffect(() => {
        FranchiseSalesStore.getState().initialize();
    }, []);

    useEffect(() => {
        apiFetch("/portal/users")
            .then((r) => r.json())
            .then((data: PortalUser[]) => { if (data) setPortalUsers(data); })
            .catch(console.error);
    }, []);

    // ─── Actions ───────────────────────────────────────────────────────────────

    const ACTIONS = [
        {
            key: "rerun",
            label: "Re-run",
            icon: RefreshDouble,
            handler: async (ids: string[]) => {
                for (const id of ids) {
                    const lead = FranchiseSalesStore.getState().leads[id];
                    if (lead) {
                        await FranchiseSalesStore.getState().queueResearch(lead.place_id, lead.name, lead.address);
                        ToastStore.getState().add(`Re-running research for ${lead.name}`, "We'll notify you when it's done.");
                    }
                }
            },
        },
        {
            key: "delete",
            label: "Delete",
            icon: Trash,
            handler: async (ids: string[]) => {
                await FranchiseSalesStore.getState().deleteLeads(ids);
                setRowSelection({});
            },
        },
    ];

    // ─── Research action ───────────────────────────────────────────────────────

    const handleResearch = useCallback(async () => {
        if (!selectedPlace) return;
        const { name, placeId, address } = selectedPlace;
        setSelectedPlace(null);
        setResetKey((k) => k + 1);
        await FranchiseSalesStore.getState().queueResearch(placeId, name, address);
        ToastStore.getState().add(`Research for ${name} has begun`, "We'll notify you when it's done.");
    }, [selectedPlace]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Enter") handleResearch(); };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [handleResearch]);

    // ─── Columns ───────────────────────────────────────────────────────────────

    const columns = useMemo(() => [
        columnHelper.display({
            id: "select",
            header: ({ table }) => (
                <Checkbox
                    checked={table.getIsAllRowsSelected()}
                    indeterminate={table.getIsSomeRowsSelected()}
                    onToggle={() => table.toggleAllRowsSelected()}
                />
            ),
            cell: ({ row }) => (
                <Checkbox
                    checked={row.getIsSelected()}
                    onToggle={() => row.toggleSelected()}
                />
            ),
        }),
        columnHelper.accessor("name", {
            header: "Restaurant",
            sortingFn: (a, b) => {
                const sa = RUN_STATUS_ORDER[a.original.run_status ?? "completed"] ?? 3;
                const sb = RUN_STATUS_ORDER[b.original.run_status ?? "completed"] ?? 3;
                if (sa !== sb) return sa - sb;
                return a.original.name.localeCompare(b.original.name);
            },
            filterFn: (row, _id, filterValue: string) =>
                row.original.name.toLowerCase().includes(filterValue.toLowerCase()),
            cell: ({ row }) => {
                const lead = row.original;
                return (
                    <div className="flex items-center gap-2">
                        <RunStatusIcon status={lead.run_status} />
                        <div className="flex flex-col gap-0.5 min-w-0">
                            <span className="text-white font-medium truncate">{lead.name}</span>
                            {lead.metadata?.owner?.name && lead.metadata.owner.name !== lead.name && (
                                <span className="text-white/40 text-xs truncate">{lead.metadata.owner.name}</span>
                            )}
                        </div>
                    </div>
                );
            },
        }),
        columnHelper.accessor("score", {
            header: "Score",
            cell: ({ row }) => {
                const score = row.original.score;
                if (score == null) return <span className="text-white/30">—</span>;
                const color = valueToColor(score);
                return (
                    <div
                        className="px-2 py-0.5 rounded text-center"
                        style={{
                            background: `linear-gradient(to right, ${color}15 ${score}%, transparent ${score}%)`,
                        }}
                    >
                        <span className="font-bold tabular-nums" style={{ color }}>{score}</span>
                    </div>
                );
            },
        }),
        columnHelper.accessor("pipeline_stage", {
            header: "Stage",
            filterFn: (row, _id, filterValue: string) => row.original.pipeline_stage === filterValue,
            cell: ({ row }) => (
                <EditableCell
                    leadId={row.original.id}
                    field="pipeline_stage"
                    value={row.original.pipeline_stage}
                    editor="listbox"
                    options={stageOptions}
                />
            ),
        }),
        columnHelper.accessor("assigned_rep", {
            header: "Rep",
            filterFn: (row, _id, filterValue: string) => row.original.assigned_rep === filterValue,
            cell: ({ row }) => (
                <EditableCell
                    leadId={row.original.id}
                    field="assigned_rep"
                    value={row.original.assigned_rep}
                    editor="listbox"
                    options={repOptions}
                />
            ),
        }),
        columnHelper.accessor("created_at", {
            header: "Added",
            cell: ({ getValue }) => (
                <span className="text-white/40 tabular-nums text-xs">
                    {new Date(getValue()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </span>
            ),
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    ], [repOptions]);

    const table = useReactTable({
        data: leadList,
        columns,
        state: {
            sorting,
            columnFilters,
            globalFilter: values.search ?? "",
            rowSelection,
        },
        onSortingChange: setSorting,
        onRowSelectionChange: setRowSelection,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getFilteredRowModel: getFilteredRowModel(),
        globalFilterFn: (row, _columnId, filterValue: string) =>
            row.original.name.toLowerCase().includes(filterValue.toLowerCase()),
    });

    const selectedRows = table.getSelectedRowModel().rows;
    const selectedIds = selectedRows.map((r) => r.original.id);
    const bulkVisible = selectedIds.length > 0;

    const handleRowAction = useCallback(
        async (action: (typeof ACTIONS)[number], ids: string[], e: React.MouseEvent) => {
            e.stopPropagation();
            await action.handler(ids);
        },
        []
    );

    return (
        <Page>
            <PageHeader
                title="Sales"
                description="Franchise eligibility research and pipeline."
                icon={<StatsUpSquare className="h-8 w-8 sm:h-10 sm:w-10" />}
            />

            <FilterBar
                axes={["pipeline_stage", "assigned_rep", "search"]}
                axisOverrides={{ assigned_rep: { options: portalUsers.map((u) => ({ value: u.user_id, label: u.name ?? u.email ?? u.user_id.slice(0, 8) })) } }}
            />

            {/* Place search + research button */}
            <div className="flex items-center gap-2">
                <div className="flex-1">
                    <PlacesAutocomplete key={resetKey} onSelect={setSelectedPlace} />
                </div>
                <button
                    onClick={handleResearch}
                    disabled={!selectedPlace}
                    className="w-24 shrink-0 rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                    Research
                </button>
            </div>

            {/* Table */}
            <div className="rounded-2xl border border-faintWhite bg-lighterBg overflow-hidden">
                {recordsLoading && <p className="p-6 text-sm text-white/40">Loading…</p>}
                {!recordsLoading && leadList.length === 0 && (
                    <p className="p-6 text-sm text-white/40">No leads yet. Search for a restaurant above.</p>
                )}
                {!recordsLoading && leadList.length > 0 && (
                    <table className="w-full text-sm">
                        <thead>
                            {table.getHeaderGroups().map((hg) => (
                                <tr key={hg.id} className="border-b border-faintWhite">
                                    {hg.headers.map((header) => (
                                        <th
                                            key={header.id}
                                            onClick={header.column.getToggleSortingHandler()}
                                            className={`text-left text-white/40 font-medium px-5 py-3.5 cursor-pointer select-none${header.column.id === "created_at" ? " hidden md:table-cell" : ""}`}
                                        >
                                            {header.isPlaceholder ? null : (
                                                <span className="flex items-center gap-1">
                                                    {flexRender(header.column.columnDef.header, header.getContext())}
                                                    {header.column.getIsSorted() === "asc" && " ↑"}
                                                    {header.column.getIsSorted() === "desc" && " ↓"}
                                                </span>
                                            )}
                                        </th>
                                    ))}
                                    <th className="w-16" />
                                </tr>
                            ))}
                        </thead>
                        <tbody className="divide-y divide-faintWhite">
                            {table.getRowModel().rows.map((row) => (
                                <tr
                                    key={row.id}
                                    onClick={() => setSelectedLeadId(row.original.id)}
                                    className={`group cursor-pointer hover:bg-white/[0.03] transition-colors ${
                                        row.original.run_status === "processing" ? "animate-pulse" :
                                        row.original.run_status === "queued" ? "opacity-50" : ""
                                    }`}
                                >
                                    {row.getVisibleCells().map((cell) => {
                                        const isDate = cell.column.id === "created_at";
                                        return (
                                            <td
                                                key={cell.id}
                                                className={`px-5 py-3.5 ${isDate ? "hidden md:table-cell" : ""}`}
                                                onClick={
                                                    cell.column.id === "select" ||
                                                    cell.column.id === "pipeline_stage" ||
                                                    cell.column.id === "assigned_rep"
                                                        ? (e) => e.stopPropagation()
                                                        : undefined
                                                }
                                            >
                                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                            </td>
                                        );
                                    })}
                                    {/* Row hover actions */}
                                    <td className="px-2 py-3.5">
                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {ACTIONS.map((action) => (
                                                <ActionBtn
                                                    key={action.key}
                                                    icon={action.icon}
                                                    label={action.label}
                                                    onClick={(e) => handleRowAction(action, [row.original.id], e)}
                                                />
                                            ))}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Pagination */}
            {pages > 1 && (
                <div className="flex items-center justify-between text-white/50 text-sm px-1">
                    <button
                        onClick={() => FranchiseSalesStore.getState().initialize(page - 1)}
                        disabled={page === 1}
                        className="disabled:opacity-30 hover:text-white transition-colors"
                    >
                        ←
                    </button>
                    <span>Page {page} of {pages}</span>
                    <button
                        onClick={() => FranchiseSalesStore.getState().initialize(page + 1)}
                        disabled={page === pages}
                        className="disabled:opacity-30 hover:text-white transition-colors"
                    >
                        →
                    </button>
                </div>
            )}

            {/* Bulk bar */}
            <div
                className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded-2xl border border-white/20 bg-darkerBg px-4 py-3 shadow-xl transition-all duration-200 ${
                    bulkVisible ? "opacity-100 translate-y-0" : "opacity-0 pointer-events-none translate-y-2"
                }`}
            >
                <span className="text-sm text-white/60 font-medium">{selectedIds.length} selected</span>
                <div className="h-4 w-px bg-white/20" />
                {ACTIONS.filter((a) => !a.noBulk).map((action) => (
                    <button
                        key={action.key}
                        onClick={(e) => handleRowAction(action, selectedIds, e)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                    >
                        <action.icon className="w-4 h-4" />
                        {action.label}
                    </button>
                ))}
                <button
                    onClick={() => setRowSelection({})}
                    className="text-white/40 hover:text-white transition-colors text-sm px-1"
                >
                    ✕
                </button>
            </div>

            {/* SlideOver */}
            <SlideOver open={!!selectedLeadId} onClose={() => setSelectedLeadId(null)}>
                {selectedLeadId && (
                    <LeadPanel leadId={selectedLeadId} onClose={() => setSelectedLeadId(null)} />
                )}
            </SlideOver>
        </Page>
    );
}
