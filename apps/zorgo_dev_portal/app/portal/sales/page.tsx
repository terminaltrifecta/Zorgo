"use client";

import { Fragment, useState, useEffect, useCallback, useMemo } from "react";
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
import { StatsUpSquare, WarningTriangle, RefreshDouble, Trash, Check, ArrowLeft, EditPencil, UserCircle } from "iconoir-react";
import { apiFetch } from "@zorgo/universal/utils/api";
import { Page } from "@/components/Page";
import { PageHeader } from "@/components/PageHeader";
import { FilterBar } from "@/components/filter";
import { SlideOver } from "@/components/SlideOver";
import { Checkbox, FieldListbox, BulkBar, type Action, type FieldListboxOption } from "@zorgo/universal/components";
import { useFilterStore } from "@/store/FilterStore";
import SalesStore, { type PreviewResponse } from "@zorgo/universal/store/SalesStore";
import { useDebounce } from "@zorgo/universal/hooks/useDebounce";
import { useDragSelect } from "@zorgo/universal/hooks/useDragSelect";
import { PIPELINE_STAGES, type Lead, type PipelineStage, type Place } from "@zorgo";
import { valueToColor } from "@zorgo/universal/utils/misc";
import { EditableCell } from "./components/EditableCell";
import { LeadPanel } from "./components/LeadPanel";
import type { PlaceSelection } from "./components/PlacesAutocomplete";
import ToastStore from "@/store/ToastStore";

const PlacesAutocomplete = dynamic(
    () => import("./components/PlacesAutocomplete").then((m) => m.PlacesAutocomplete),
    { ssr: false }
);

const HexGridMap = dynamic(
    () => import("./components/HexGridMap").then((m) => m.HexGridMap),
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

// Block-mode only — paginated view has no stable tier order across pages.
const TIER_LABELS = ["New", "Won", "Active", "Lost"] as const;
const NON_TERMINAL_STAGES = new Set<PipelineStage>(["new", "contacted", "demoing"]);
function tierOf(lead: Lead): number {
    if (lead.preview) return 0;
    if (lead.pipeline_stage === "won") return 1;
    if (lead.pipeline_stage === "lost") return 3;
    return 2;
}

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
    const leads = SalesStore((s) => s.leads);
    const pageIds = SalesStore((s) => s.pageIds);
    const recordsLoading = SalesStore((s) => s.recordsLoading);
    const total = SalesStore((s) => s.total);
    const page = SalesStore((s) => s.page);
    const pageSize = SalesStore((s) => s.pageSize);
    const pages = Math.ceil(total / pageSize);

    const values = useFilterStore((s) => s.values);
    const isBlockMode = !!values.block;
    const debouncedBlock = useDebounce(values.block, 350);

    const [portalUsers, setPortalUsers] = useState<PortalUser[]>([]);
    const [selectedPlace, setSelectedPlace] = useState<PlaceSelection | null>(null);
    const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
    const [sorting, setSorting] = useState<SortingState>([{ id: "name", desc: false }]);
    const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
    const [resetKey, setResetKey] = useState(0);
    const [preview, setPreview] = useState<PreviewResponse | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [overriddenRejectIds, setOverriddenRejectIds] = useState<Set<string>>(new Set());
    const isPreviewMode = preview !== null;

    const selectedBlockIds = useMemo(() => new Set(isBlockMode ? values.block!.split(",") : []), [isBlockMode, values.block]);

    let researchLabel = "Research";
    if (!selectedPlace) {
        if (previewLoading) researchLabel = "Researching…";
        else if (selectedBlockIds.size > 0) researchLabel = `Research ${selectedBlockIds.size} block${selectedBlockIds.size === 1 ? "" : "s"}`;
    }
    const researchDisabled = selectedPlace ? false : selectedBlockIds.size === 0 || previewLoading || isPreviewMode;

    const displayList = useMemo(() => {
        if (isBlockMode) return Object.values(leads).filter((l) => l.block_id && selectedBlockIds.has(l.block_id));
        return pageIds.map((id) => leads[id]).filter((l): l is Lead => !!l);
    }, [isBlockMode, leads, pageIds, selectedBlockIds]);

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
        SalesStore.getState().initialize();
    }, []);

    useEffect(() => {
        if (debouncedBlock) SalesStore.getState().loadLeadsForBlocks(debouncedBlock.split(","));
    }, [debouncedBlock]);

    useEffect(() => {
        apiFetch("/portal/users")
            .then((r) => r.json())
            .then((data: PortalUser[]) => { if (data) setPortalUsers(data); })
            .catch(console.error);
    }, []);

    // ─── Research action ───────────────────────────────────────────────────────

    const handleResearch = useCallback(async () => {
        if (!selectedPlace) return;
        const { name, place_id, address, lat, lng } = selectedPlace;
        setSelectedPlace(null);
        setResetKey((k) => k + 1);
        await SalesStore.getState().queueResearch(place_id, name, address ?? "", lat, lng);
        ToastStore.getState().add(`Research for ${name} has begun`, "We'll notify you when it's done.");
    }, [selectedPlace]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Enter") handleResearch(); };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [handleResearch]);

    const handleResearchClick = useCallback(async () => {
        if (selectedPlace) {
            await handleResearch();
            return;
        }
        if (selectedBlockIds.size === 0) return;

        setPreviewLoading(true);
        const result = await SalesStore.getState().runPreview([...selectedBlockIds]);
        setPreviewLoading(false);
        setPreview(result);

        const selection: RowSelectionState = {};
        for (const block of result?.blocks ?? []) {
            for (const survivor of block.survivors) selection[`preview-${survivor.place_id}`] = true;
        }
        setRowSelection(selection);
    }, [selectedPlace, selectedBlockIds, handleResearch]);

    const toggleRejectOverride = useCallback((placeId: string) => {
        setOverriddenRejectIds((prev) => {
            const next = new Set(prev);
            if (next.has(placeId)) next.delete(placeId);
            else next.add(placeId);
            return next;
        });
    }, []);

    const exitPreview = useCallback(() => {
        setPreview(null);
        setOverriddenRejectIds(new Set());
        setRowSelection({});
        SalesStore.getState().resetPreview();
    }, []);

    const handleConfirm = useCallback(async () => {
        if (!preview) return;

        const blocksPayload = preview.blocks
            .map((block) => {
                const checked: Place[] = [];

                for (const survivor of block.survivors) {
                    if (rowSelection[`preview-${survivor.place_id}`]) checked.push(survivor);
                }
                for (const reject of block.rejects) {
                    if (overriddenRejectIds.has(reject.place_id)) checked.push(reject);
                }
                for (const lead of Object.values(SalesStore.getState().leads)) {
                    if (lead.preview || lead.read_only || lead.block_id !== block.blockId) continue;
                    if (!rowSelection[lead.id]) continue;
                    checked.push({ place_id: lead.place_id, name: lead.name, lat: lead.lat ?? 0, lng: lead.lng ?? 0, address: lead.address });
                }

                return { blockId: block.blockId, checked };
            })
            .filter((b) => b.checked.length > 0);

        if (blocksPayload.length === 0) return;

        const res = await apiFetch("/sales/commit", {
            method: "POST",
            body: JSON.stringify({ blocks: blocksPayload }),
        });
        if (!res.ok) {
            ToastStore.getState().add("Commit failed", "Try again.");
            return;
        }

        const count = blocksPayload.reduce((n, b) => n + b.checked.length, 0);
        ToastStore.getState().add(`Queued research for ${count} restaurant${count === 1 ? "" : "s"}`, "We'll notify you as results come in.");
        exitPreview();
    }, [preview, rowSelection, overriddenRejectIds, exitPreview]);

    // Preview was scoped to the prior block selection, so it's invalid now.
    useEffect(exitPreview, [values.block]);

    // ─── Actions ───────────────────────────────────────────────────────────────

    // Add a bulk-editable lead field here — nowhere else — and it gets a bulk action for free.
    const BULK_EDITABLE_FIELDS: { field: "pipeline_stage" | "assigned_rep"; label: string; icon: React.ElementType; options: FieldListboxOption[] }[] = [
        { field: "pipeline_stage", label: "Stage", icon: EditPencil, options: stageOptions },
        { field: "assigned_rep", label: "Assign rep", icon: UserCircle, options: repOptions },
    ];

    const ACTIONS: Action<Lead>[] = isPreviewMode
        ? [
            {
                key: "confirm",
                label: "Confirm",
                icon: Check,
                handler: async () => { await handleConfirm(); },
            },
        ]
        : [
            {
                key: "rerun",
                label: "Re-run",
                icon: RefreshDouble,
                handler: async (rows) => {
                    for (const lead of rows) {
                        await SalesStore.getState().queueResearch(lead.place_id, lead.name, lead.address, lead.lat, lead.lng);
                        ToastStore.getState().add(`Re-running research for ${lead.name}`, "We'll notify you when it's done.");
                    }
                },
            },
            {
                key: "delete",
                label: "Delete",
                icon: Trash,
                handler: async (rows) => {
                    await SalesStore.getState().deleteLeads(rows.map((r) => r.id));
                    setRowSelection({});
                },
            },
            // Bulk-only — no per-row equivalent, rows already have inline EditableCell for this.
            ...BULK_EDITABLE_FIELDS.map(({ field, label, icon, options }) => ({
                key: `bulk-${field}`,
                label,
                icon,
                allowBulk: true,
                render: (rows: Lead[]) => (
                    <FieldListbox
                        label={label}
                        value={null}
                        options={options}
                        onChange={(next) => SalesStore.getState().bulkUpdateLeads(rows.map((r) => r.id), { [field]: next } as Partial<Lead>)}
                    />
                ),
            })),
        ];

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
            cell: ({ row }) =>
                !row.getCanSelect() ? null : (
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
            cell: ({ row }) => {
                if (row.original.read_only) {
                    return (
                        <span className="inline-flex items-center rounded-full border border-green-400/30 bg-green-400/10 px-2 py-0.5 text-xs text-green-300">
                            Active customer
                        </span>
                    );
                }
                if (row.original.preview) return <span className="text-white/30">—</span>;
                return (
                    <EditableCell
                        leadId={row.original.id}
                        field="pipeline_stage"
                        value={row.original.pipeline_stage}
                        editor="listbox"
                        options={stageOptions}
                    />
                );
            },
        }),
        columnHelper.accessor("assigned_rep", {
            header: "Rep",
            filterFn: (row, _id, filterValue: string) => row.original.assigned_rep === filterValue,
            cell: ({ row }) =>
                row.original.read_only || row.original.preview ? (
                    <span className="text-white/30">—</span>
                ) : (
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
            cell: ({ getValue }) => {
                const raw = getValue();
                if (!raw) return <span className="text-white/30">—</span>;
                return (
                    <span className="text-white/40 tabular-nums text-xs">
                        {new Date(raw).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </span>
                );
            },
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    ], [repOptions]);

    // TODO: This should use the generic table from @zorgo/universal/components/Table and the cool features implemented in this table should be 
    // made generic and fed into that table so that any table we make can easily use it (when this is migrated, the events table should also benefit
    // from the drag select, nicer checkboxes, etc.)
    const table = useReactTable({
        data: displayList,
        columns,
        getRowId: (row) => row.id,
        enableRowSelection: (row) => {
            if (row.original.read_only) return false;
            if (!isPreviewMode) return true;
            return row.original.preview === true || NON_TERMINAL_STAGES.has(row.original.pipeline_stage);
        },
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

    const dragSelect = useDragSelect<string>({
        isSelected: (id) => !!rowSelection[id],
        onToggle: (id, selected) => setRowSelection((prev) => ({ ...prev, [id]: selected })),
    });
    useEffect(() => {
        window.addEventListener("pointerup", dragSelect.endDrag);
        return () => window.removeEventListener("pointerup", dragSelect.endDrag);
    }, [dragSelect.endDrag]);

    // Stable filter() partition keeps sort order within each tier.
    const bodyRows = table.getRowModel().rows;
    const tieredRows = isBlockMode ? [0, 1, 2, 3].flatMap((t) => bodyRows.filter((r) => tierOf(r.original) === t)) : bodyRows;
    const colSpan = columns.length + 1;

    const handleRowAction = useCallback(
        async (action: Action<Lead>, rows: Lead[], e: React.MouseEvent) => {
            e.stopPropagation();
            await action.handler?.(rows);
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

            <HexGridMap />

            <FilterBar
                axes={["pipeline_stage", "assigned_rep", "search"]}
                axisOverrides={{ assigned_rep: { options: portalUsers.map((u) => ({ value: u.user_id, label: u.name ?? u.email ?? u.user_id.slice(0, 8) })) } }}
            />

            {/* Research button researches the picked place, or previews selected blocks if none picked */}
            <div className="flex items-center justify-between">
                <PlacesAutocomplete key={resetKey} onSelect={setSelectedPlace} onClear={() => setSelectedPlace(null)} />
                <button
                    onClick={handleResearchClick}
                    disabled={researchDisabled}
                    className="h-10 w-48 shrink-0 rounded-2xl border border-white/20 bg-white/10 px-3 text-sm font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                    {researchLabel}
                </button>
            </div>

            {preview && (
                <div className="flex items-center justify-between px-1">
                    <p className="text-xs text-white/40">
                        Estimated cost: ${preview.totalCostEstimate.toFixed(2)}
                    </p>
                    <button
                        onClick={exitPreview}
                        className="flex items-center gap-1 text-xs text-white/50 hover:text-white transition-colors"
                    >
                        <ArrowLeft className="w-3 h-3" />
                        Back to browse
                    </button>
                </div>
            )}

            {/* Table */}
            <div className="rounded-2xl border border-faintWhite bg-lighterBg overflow-hidden">
                {recordsLoading && !isBlockMode && <p className="p-6 text-sm text-white/40">Loading…</p>}
                {!recordsLoading && displayList.length === 0 && (
                    <p className="p-6 text-sm text-white/40">
                        {isBlockMode ? "No leads in the selected blocks yet." : "No leads yet. Search for a restaurant above."}
                    </p>
                )}
                {!recordsLoading && displayList.length > 0 && (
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
                            {tieredRows.map((row, i) => {
                                const tier = tierOf(row.original);
                                const prevRow = tieredRows[i - 1];
                                const showTierHeader = isBlockMode && (!prevRow || tierOf(prevRow.original) !== tier);
                                return (
                                <Fragment key={row.id}>
                                {showTierHeader && (
                                    <tr key={`tier-${tier}`}>
                                        <td colSpan={colSpan} className="px-5 py-2 text-xs font-medium text-white/40 bg-white/[0.02]">
                                            {TIER_LABELS[tier]}
                                        </td>
                                    </tr>
                                )}
                                <tr
                                    key={row.id}
                                    onClick={row.original.read_only ? undefined : () => setSelectedLeadId(row.original.id)}
                                    className={`group transition-colors ${row.original.read_only ? "" : "cursor-pointer hover:bg-white/[0.03]"} ${
                                        row.original.run_status === "processing" ? "animate-pulse" :
                                        row.original.run_status === "queued" ? "opacity-50" : ""
                                    }`}
                                >
                                    {row.getVisibleCells().map((cell) => {
                                        const isDate = cell.column.id === "created_at";
                                        const isSelect = cell.column.id === "select";
                                        return (
                                            <td
                                                key={cell.id}
                                                className={`px-5 py-3.5 ${isDate ? "hidden md:table-cell" : ""}`}
                                                onClick={
                                                    isSelect
                                                        ? (e) => { e.stopPropagation(); if (row.getCanSelect()) row.toggleSelected(); }
                                                        : cell.column.id === "pipeline_stage" || cell.column.id === "assigned_rep"
                                                            ? (e) => e.stopPropagation()
                                                            : undefined
                                                }
                                                onPointerDown={isSelect && row.getCanSelect() ? (e) => { e.stopPropagation(); dragSelect.onRowPointerDown(row.original.id); } : undefined}
                                                onPointerEnter={isSelect && row.getCanSelect() ? () => dragSelect.onRowPointerEnter(row.original.id) : undefined}
                                            >
                                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                            </td>
                                        );
                                    })}
                                    {/* Row hover actions — Confirm is bulk-only, so hidden per-row in preview mode */}
                                    <td className="px-2 py-3.5">
                                        {!row.original.read_only && !isPreviewMode && (
                                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                {ACTIONS.filter((action) => !action.render).map((action) => (
                                                    <ActionBtn
                                                        key={action.key}
                                                        icon={action.icon}
                                                        label={action.label}
                                                        onClick={(e) => handleRowAction(action, [row.original], e)}
                                                    />
                                                ))}
                                            </div>
                                        )}
                                    </td>
                                </tr>
                                </Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Not merged into `leads` — a reject's reason isn't a Lead field. */}
            {preview && preview.blocks.some((b) => b.rejects.length > 0) && (
                <details className="rounded-2xl border border-faintWhite bg-lighterBg overflow-hidden">
                    <summary className="cursor-pointer px-5 py-3.5 text-sm text-white/50 select-none">
                        Rejected ({preview.blocks.reduce((n, b) => n + b.rejects.length, 0)})
                    </summary>
                    <div className="divide-y divide-faintWhite">
                        {preview.blocks.flatMap((b) => b.rejects).map((reject) => (
                            <div key={reject.place_id} className="flex items-center gap-3 px-5 py-3">
                                <Checkbox
                                    checked={overriddenRejectIds.has(reject.place_id)}
                                    onToggle={() => toggleRejectOverride(reject.place_id)}
                                />
                                <div className="flex flex-col min-w-0">
                                    <span className="text-white text-sm truncate">{reject.name}</span>
                                    <span className="text-white/40 text-xs truncate">{reject.reason}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </details>
            )}

            {/* Pagination */}
            {pages > 1 && !isBlockMode && (
                <div className="flex items-center justify-between text-white/50 text-sm px-1">
                    <button
                        onClick={() => SalesStore.getState().initialize(page - 1)}
                        disabled={page === 1}
                        className="disabled:opacity-30 hover:text-white transition-colors"
                    >
                        ←
                    </button>
                    <span>Page {page} of {pages}</span>
                    <button
                        onClick={() => SalesStore.getState().initialize(page + 1)}
                        disabled={page === pages}
                        className="disabled:opacity-30 hover:text-white transition-colors"
                    >
                        →
                    </button>
                </div>
            )}

            {/* Bulk bar */}
            <BulkBar count={selectedIds.length} onClear={() => setRowSelection({})}>
                {ACTIONS.map((action) =>
                    action.render ? (
                        <Fragment key={action.key}>{action.render(selectedRows.map((r) => r.original))}</Fragment>
                    ) : (
                        <button
                            key={action.key}
                            onClick={(e) => handleRowAction(action, selectedRows.map((r) => r.original), e)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                        >
                            <action.icon className="w-4 h-4" />
                            {action.label}
                        </button>
                    )
                )}
            </BulkBar>

            {/* SlideOver */}
            <SlideOver open={!!selectedLeadId} onClose={() => setSelectedLeadId(null)}>
                {selectedLeadId && (
                    <LeadPanel leadId={selectedLeadId} onClose={() => setSelectedLeadId(null)} />
                )}
            </SlideOver>
        </Page>
    );
}
