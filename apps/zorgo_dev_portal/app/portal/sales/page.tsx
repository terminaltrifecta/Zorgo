"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, TrendingUp, ChevronRight } from "lucide-react";
import dynamic from "next/dynamic";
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
} from "@zorgo";
import { valueToColor } from "@zorgo/universal/utils/misc";
import FranchiseSalesStore, { type SalesRecord } from "@zorgo/universal/store/FranchiseSalesStore";

import { usePagination } from "@/components/Paginator";

type View = "search" | "result" | "table";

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
    const records = FranchiseSalesStore((s) => s.records);
    const recentList: SalesRecord[] = Object.values(records);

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
                        recentList.map((r) => (
                            <button
                                key={r.place_id}
                                onClick={() => onSelectResult({ placeId: r.place_id, name: r.name, address: r.address })}
                                className="w-full flex items-center justify-between rounded-xl bg-lighterBg border border-white/10 px-4 py-3.5 hover:border-white/30 transition-colors group"
                            >
                                <div className="flex flex-col items-start gap-0.5">
                                    <span className="text-white text-sm font-medium">{r.name}</span>
                                    {r.owner?.name && r.owner.name !== r.name && (
                                        <span className="text-white/40 text-xs">{r.owner.name}</span>
                                    )}
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                    <span
                                        className="text-xs font-bold"
                                        style={{ color: valueToColor(r.score) }}
                                    >
                                        {r.score}
                                    </span>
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
    placeId,
    onBack,
}: {
    placeId: string;
    onBack: () => void;
}) {
    const records = FranchiseSalesStore((s) => s.records);
    const isLoading = FranchiseSalesStore((s) => s.loading[placeId] ?? false);
    const errorMsg = FranchiseSalesStore((s) => s.error[placeId] ?? null);
    const result = records[placeId];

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

    if (!result) {
        return (
            <div className="flex flex-col gap-8">
                {backButton}
                <p className="text-white/40 text-sm">No data available.</p>
            </div>
        );
    }

    const sections = toDisplaySections(result);

    return (
        <div className="flex flex-col gap-8">
            {backButton}

            <div className="flex flex-col gap-1">
                <h2 className="text-2xl font-semibold tracking-tight">{result.name}</h2>
                <p className="text-white/40 text-sm">{result.address}</p>
            </div>

            <ScoreCircle score={result.score} />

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
    onSelect: (placeId: string) => void;
}) {
    const records = FranchiseSalesStore((s) => s.records);
    const recordsLoading = FranchiseSalesStore((s) => s.recordsLoading);
    const sorted = Object.values(records).sort(
        (a, b) => new Date(b.fetched_at).getTime() - new Date(a.fetched_at).getTime()
    );
    const { page, setPage, pages, visible } = usePagination<SalesRecord>(sorted, 30);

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
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((r, i) => (
                                    <tr
                                        key={r.place_id}
                                        onClick={() => onSelect(r.place_id)}
                                        className={`cursor-pointer hover:bg-white/5 transition-colors ${i !== visible.length - 1 ? "border-b border-white/10" : ""}`}
                                    >
                                        <td className="px-5 py-4">
                                            <div className="flex flex-col gap-0.5">
                                                <span className="text-white font-medium">
                                                    {r.name || <span className="text-white/30">—</span>}
                                                </span>
                                                {r.owner?.name && r.owner.name !== r.name && (
                                                    <span className="text-white/40 text-xs">{r.owner.name}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-5 py-4 text-right">
                                            <span
                                                className="font-bold"
                                                style={{ color: valueToColor(r.score) }}
                                            >
                                                {r.score}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4 text-right text-white/40 hidden md:table-cell">
                                            {new Date(r.fetched_at).toLocaleDateString("en-US", {
                                                month: "short",
                                                day: "numeric",
                                                year: "numeric",
                                            })}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {pages > 1 && (
                        <div className="flex items-center justify-between text-white/50 text-sm px-1">
                            <button
                                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                                disabled={page === 1}
                                className="disabled:opacity-30 hover:text-white transition-colors"
                            >
                                ←
                            </button>
                            <span>Page {page} of {pages}</span>
                            <button
                                onClick={() => setPage((p) => Math.min(p + 1, pages))}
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
    const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);

    useEffect(() => {
        FranchiseSalesStore.getState().initialize();
    }, []);

    function handleSelectResult({ placeId, name, address }: PlaceSelection) {
        setSelectedPlaceId(placeId);
        setView("result");
        FranchiseSalesStore.getState().assess(placeId, name, address);
    }

    function handleBack() {
        setView("search");
        setSelectedPlaceId(null);
    }

    function handleTableSelect(placeId: string) {
        setSelectedPlaceId(placeId);
        setView("result");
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

            {view === "result" && selectedPlaceId && (
                <ResultView
                    placeId={selectedPlaceId}
                    onBack={handleBack}
                />
            )}
            {view === "table" && (
                <TableView
                    onBack={handleBack}
                    onSelect={handleTableSelect}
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
