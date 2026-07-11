"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, TrendingUp, ChevronRight } from "lucide-react";
import dynamic from "next/dynamic";
import { Listbox, ListboxButton, ListboxOptions, ListboxOption } from "@headlessui/react";
import supabase from "@/lib/supabase";
import type { PlaceSelection } from "./components/PlacesAutocomplete";

const PlacesAutocomplete = dynamic(
    () => import("./components/PlacesAutocomplete").then((m) => m.PlacesAutocomplete),
    { ssr: false }
);
import {
    scoreToLabel,
    toDisplaySections,
    type DisplaySection,
    type BaseTip,
    type Lead,
} from "@zorgo";
import { valueToColor } from "@zorgo/universal/utils/misc";
import FranchiseSalesStore from "@zorgo/universal/store/FranchiseSalesStore";

type View = "search" | "result" | "table";

type PortalUser = { user_id: string; portal_role: string };

// ─── Rep Pill ─────────────────────────────────────────────────────────────────

function RepPill({
    value,
    users,
    onChange,
}: {
    leadId: string;
    value: string | null;
    users: PortalUser[];
    onChange: (userId: string | null) => void;
}) {
    const current = users.find((u) => u.user_id === value);
    const label = current ? current.user_id.slice(0, 8) : "Unassigned";

    return (
        <Listbox value={value} onChange={onChange}>
            <div className="relative">
                <ListboxButton
                    onClick={(e: React.MouseEvent) => e.stopPropagation()}
                    className="flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium border border-white/10 bg-lighterBg text-white/60 hover:text-white hover:border-white/30 transition-colors"
                >
                    {label}
                    {current && (
                        <span className="ml-1 px-1 py-0.5 rounded text-white/40 bg-white/5 text-xs">
                            {current.portal_role}
                        </span>
                    )}
                </ListboxButton>
                <ListboxOptions
                    onClick={(e: React.MouseEvent) => e.stopPropagation()}
                    className="absolute z-10 mt-1 min-w-40 rounded-xl border border-white/10 bg-darkerBg py-1 shadow-lg focus:outline-none"
                >
                    <ListboxOption
                        value={null}
                        className="cursor-pointer px-3 py-2 text-xs text-white/50 hover:text-white hover:bg-white/5 transition-colors"
                    >
                        Unassigned
                    </ListboxOption>
                    {users.map((u) => (
                        <ListboxOption
                            key={u.user_id}
                            value={u.user_id}
                            className="cursor-pointer px-3 py-2 text-xs text-white/70 hover:text-white hover:bg-white/5 transition-colors flex items-center gap-2"
                        >
                            <span>{u.user_id.slice(0, 8)}</span>
                            <span className="text-white/30">{u.portal_role}</span>
                        </ListboxOption>
                    ))}
                </ListboxOptions>
            </div>
        </Listbox>
    );
}

// ─── Score Circle ────────────────────────────────────────────────────────────

function ScoreCircle({ score }: { score: number }) {
    const color = valueToColor(score);
    const label = scoreToLabel(score);
    return (
        <div className="flex flex-col items-center gap-3">
            <div
                className="w-24 h-24 rounded-full flex items-center justify-center border-4 text-3xl font-bold text-white"
                style={{ borderColor: color }}
            >
                <span style={{ color }}>{score}</span>
            </div>
            <span
                className="text-sm font-semibold px-3 py-1 rounded-full border"
                style={{ color, borderColor: color, backgroundColor: `${color}18` }}
            >
                {label}
            </span>
        </div>
    );
}

// ─── Tip Card ────────────────────────────────────────────────────────────────

function TipCard({ tip }: { tip: BaseTip }) {
    const hasValue = tip.value != null;
    return (
        <div className="rounded-xl bg-darkerBg border border-white/10 p-4 flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
                <span className="text-white text-sm font-semibold leading-snug">{tip.title}</span>
                {hasValue && (
                    <span
                        className="text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                        style={{
                            color: valueToColor(tip.value!),
                            backgroundColor: `${valueToColor(tip.value!)}20`,
                        }}
                    >
                        {tip.value}
                    </span>
                )}
            </div>
            <p className="text-white/60 text-xs leading-relaxed">{tip.body}</p>
        </div>
    );
}

// ─── Section Card ─────────────────────────────────────────────────────────────

function SectionCard({ section }: { section: DisplaySection }) {
    const gridClass =
        section.variant === "tips"
            ? "grid grid-cols-1 sm:grid-cols-2 gap-3"
            : "flex flex-col gap-3";

    return (
        <div className="rounded-2xl bg-lighterBg border border-white/10 p-5 flex flex-col gap-4">
            <h3 className="text-white font-semibold text-base">{section.title}</h3>
            <div className={gridClass}>
                {section.items.map((tip, i) => (
                    <TipCard key={i} tip={tip} />
                ))}
            </div>
        </div>
    );
}

// ─── Search View ─────────────────────────────────────────────────────────────

function SearchView({
    onSelectResult,
    onTableView,
    initialQuery,
}: {
    onSelectResult: (selection: PlaceSelection) => void;
    onTableView: () => void;
    initialQuery?: string;
}) {
    const leads = FranchiseSalesStore((s) => s.leads);
    const recentList: Lead[] = Object.values(leads);

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                    <TrendingUp className="w-7 h-7 text-white/60" />
                    <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Sales</h1>
                </div>
                <p className="text-white/50 text-sm">Find a restaurant to assess franchise eligibility.</p>
            </div>

            <PlacesAutocomplete onSelect={onSelectResult} initialValue={initialQuery} />

            {/* Recent */}
            <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                    <span className="text-white/60 text-sm font-medium">Recent</span>
                    <button
                        onClick={onTableView}
                        className="text-xs font-semibold px-3 py-1.5 rounded-full border border-white/20 text-white/60 hover:text-white hover:border-white/40 transition-colors"
                    >
                        Table View
                    </button>
                </div>
                <div className="flex flex-col gap-2">
                    {recentList.length === 0 ? (
                        <p className="text-white/40 text-sm px-1">No recent searches.</p>
                    ) : (
                        recentList.map((lead) => (
                            <button
                                key={lead.id}
                                onClick={() => onSelectResult({ placeId: lead.place_id, name: lead.name, address: lead.address })}
                                className="w-full flex items-center justify-between rounded-xl bg-lighterBg border border-white/10 px-4 py-3.5 hover:border-white/30 transition-colors group"
                            >
                                <div className="flex flex-col items-start gap-0.5">
                                    <span className="text-white text-sm font-medium">{lead.name}</span>
                                    {lead.metadata?.owner?.name && lead.metadata.owner.name !== lead.name && (
                                        <span className="text-white/40 text-xs">{lead.metadata.owner.name}</span>
                                    )}
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                    {lead.score != null && (
                                        <span
                                            className="text-xs font-bold"
                                            style={{ color: valueToColor(lead.score) }}
                                        >
                                            {lead.score}
                                        </span>
                                    )}
                                    <ChevronRight className="w-4 h-4 text-white/30 group-hover:text-white/60 transition-colors" />
                                </div>
                            </button>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}

// ─── Result View ──────────────────────────────────────────────────────────────

function ResultView({
    leadId,
    onBack,
}: {
    leadId: string;
    onBack: () => void;
}) {
    const lead = FranchiseSalesStore((s) => s.leads[leadId]);
    const isLoading = lead?.run_status === 'queued' || lead?.run_status === 'processing';
    const errorMsg = lead?.run_status === 'failed' ? 'Research failed — try again.' : null;

    const backButton = (
        <div className="flex items-center gap-3">
            <button
                onClick={onBack}
                className="flex items-center gap-1.5 text-white/50 hover:text-white transition-colors text-sm"
            >
                <ArrowLeft className="w-4 h-4" />
                Back
            </button>
        </div>
    );

    if (isLoading) {
        return (
            <div className="flex flex-col gap-8">
                {backButton}
                <p className="text-white/60 text-sm">
                    Analyzing
                    <span className="inline-flex gap-0.5 ml-1">
                        {[0, 1, 2].map((i) => (
                            <span
                                key={i}
                                className="w-1 h-1 rounded-full bg-white/60 animate-bounce"
                                style={{ animationDelay: `${i * 150}ms` }}
                            />
                        ))}
                    </span>
                </p>
            </div>
        );
    }

    if (errorMsg) {
        return (
            <div className="flex flex-col gap-8">
                {backButton}
                <p className="text-red-400 text-sm">{errorMsg}</p>
            </div>
        );
    }

    if (!lead || !lead.metadata) {
        return (
            <div className="flex flex-col gap-8">
                {backButton}
                <p className="text-white/40 text-sm">No data available.</p>
            </div>
        );
    }

    const sections = toDisplaySections(lead.metadata);

    return (
        <div className="flex flex-col gap-8">
            {backButton}

            <div className="flex flex-col gap-1">
                <h2 className="text-2xl font-semibold tracking-tight">{lead.name}</h2>
                <p className="text-white/40 text-sm">{lead.address}</p>
            </div>

            {lead.score != null && <ScoreCircle score={lead.score} />}

            <div className="flex flex-col gap-4">
                {sections.map((section) => (
                    <SectionCard key={section.id} section={section} />
                ))}
            </div>
        </div>
    );
}

// ─── Table View ───────────────────────────────────────────────────────────────

function TableView({
    onBack,
    onSelect,
}: {
    onBack: () => void;
    onSelect: (leadId: string) => void;
}) {
    const leads = FranchiseSalesStore((s) => s.leads);
    const recordsLoading = FranchiseSalesStore((s) => s.recordsLoading);
    const total = FranchiseSalesStore((s) => s.total);
    const page = FranchiseSalesStore((s) => s.page);
    const pageSize = FranchiseSalesStore((s) => s.pageSize);
    const sorted = Object.values(leads).sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    const pages = Math.ceil(total / pageSize);

    const [portalUsers, setPortalUsers] = useState<PortalUser[]>([]);

    useEffect(() => {
        supabase
            .from("permissions")
            .select("user_id, portal_role")
            .not("portal_role", "is", null)
            .then(({ data }) => { if (data) setPortalUsers(data as PortalUser[]); });
    }, []);

    return (
        <div className="flex flex-col gap-8">
            <div className="flex items-center justify-between">
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-3">
                        <TrendingUp className="w-7 h-7 text-white/60" />
                        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Sales</h1>
                    </div>
                </div>
                <button
                    onClick={onBack}
                    className="text-xs font-semibold px-3 py-1.5 rounded-full border border-white/20 text-white/60 hover:text-white hover:border-white/40 transition-colors"
                >
                    ← Search
                </button>
            </div>

            {recordsLoading ? (
                <p className="text-white/40 text-sm">Loading records…</p>
            ) : (
                <>
                    <div className="rounded-2xl bg-lighterBg border border-white/10 overflow-hidden">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-white/10">
                                    <th className="text-left text-white/40 font-medium px-5 py-3.5">Restaurant</th>
                                    <th className="text-right text-white/40 font-medium px-5 py-3.5">Score</th>
                                    <th className="text-right text-white/40 font-medium px-5 py-3.5 hidden md:table-cell">Date</th>
                                    <th className="text-right text-white/40 font-medium px-5 py-3.5 hidden lg:table-cell">Rep</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sorted.map((lead, i) => (
                                    <tr
                                        key={lead.id}
                                        onClick={() => onSelect(lead.id)}
                                        className={`cursor-pointer hover:bg-white/5 transition-colors ${i !== sorted.length - 1 ? "border-b border-white/10" : ""}`}
                                    >
                                        <td className="px-5 py-4">
                                            <div className="flex flex-col gap-0.5">
                                                <span className="text-white font-medium">
                                                    {lead.name || <span className="text-white/30">—</span>}
                                                </span>
                                                {lead.metadata?.owner?.name && lead.metadata.owner.name !== lead.name && (
                                                    <span className="text-white/40 text-xs">{lead.metadata.owner.name}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-5 py-4 text-right">
                                            {lead.score != null && (
                                                <span
                                                    className="font-bold"
                                                    style={{ color: valueToColor(lead.score) }}
                                                >
                                                    {lead.score}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-5 py-4 text-right text-white/40 hidden md:table-cell">
                                            {new Date(lead.created_at).toLocaleDateString("en-US", {
                                                month: "short",
                                                day: "numeric",
                                                year: "numeric",
                                            })}
                                        </td>
                                        <td
                                            className="px-5 py-4 text-right hidden lg:table-cell"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <RepPill
                                                leadId={lead.id}
                                                value={lead.assigned_rep}
                                                users={portalUsers}
                                                onChange={(userId) =>
                                                    FranchiseSalesStore.getState().updateLead(lead.id, { assigned_rep: userId })
                                                }
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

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
                </>
            )}
        </div>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function SalesPageInner() {
    const searchParams = useSearchParams();
    const initialQuery = searchParams.get("q") ?? undefined;

    const [view, setView] = useState<View>("search");
    const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

    useEffect(() => {
        FranchiseSalesStore.getState().initialize();
    }, []);

    async function handleSelectResult({ placeId, name, address }: PlaceSelection) {
        const existing = FranchiseSalesStore.getState().findByPlaceId(placeId);
        if (existing) {
            setSelectedLeadId(existing.id);
            setView("result");
            return;
        }
        try {
            const leadId = await FranchiseSalesStore.getState().queueResearch(placeId, name, address);
            setSelectedLeadId(leadId);
            setView("result");
        } catch {
            // error is in store
        }
    }

    function handleBack() {
        setView("search");
        setSelectedLeadId(null);
    }

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6">
            {view === "search" && (
                <SearchView
                    onSelectResult={handleSelectResult}
                    onTableView={() => setView("table")}
                    initialQuery={initialQuery}
                />
            )}

            {view === "result" && selectedLeadId && (
                <ResultView
                    leadId={selectedLeadId}
                    onBack={handleBack}
                />
            )}
            {view === "table" && (
                <TableView
                    onBack={handleBack}
                    onSelect={(leadId) => {
                        setSelectedLeadId(leadId);
                        setView("result");
                    }}
                />
            )}
        </div>
    );
}

export default function SalesPage() {
    return (
        <Suspense>
            <SalesPageInner />
        </Suspense>
    );
}
