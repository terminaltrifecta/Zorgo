"use client";

import { useState } from "react";
import { ArrowLeft, TrendingUp, Search, ChevronRight } from "lucide-react";
import {
    mockSalesResponses,
    scoreToLabel,
    toDisplaySections,
    type FranchiseEligibility,
    type DisplaySection,
    type BaseTip,
} from "@zorgo";
import { valueToColor } from "@zorgo/universal/utils/misc";

// TODO: REPLACE WITH ZUSTAND STORE VALUE
const MOCK_RESULTS = mockSalesResponses as Array<
    FranchiseEligibility & { place_id: string; name: string; address: string }
>;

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
}: {
    onSelectResult: (placeId: string) => void;
    onTableView: () => void;
}) {
    return (
        <div className="flex flex-col gap-10">
            <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                    <TrendingUp className="w-7 h-7 text-white/60" />
                    <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Sales</h1>
                </div>
                <p className="text-white/50 text-sm">Find a restaurant to assess franchise eligibility.</p>
            </div>

            {/* Search input — placeholder until Google Places Autocomplete is wired */}
            <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                <input
                    type="text"
                    placeholder="Search for a restaurant…"
                    className="w-full rounded-xl bg-lighterBg border border-white/10 text-white placeholder:text-white/30 text-sm pl-10 pr-4 py-3.5 focus:outline-none focus:border-white/30 transition-colors"
                />
            </div>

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
                    {MOCK_RESULTS.map((r) => (
                        <button
                            key={r.place_id}
                            onClick={() => onSelectResult(r.place_id)}
                            className="w-full flex items-center justify-between rounded-xl bg-lighterBg border border-white/10 px-4 py-3.5 hover:border-white/30 transition-colors group"
                        >
                            <div className="flex flex-col items-start gap-0.5">
                                <span className="text-white text-sm font-medium">{r.name}</span>
                                <span className="text-white/40 text-xs">{r.address}</span>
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
                    ))}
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
    // TODO: REPLACE WITH ZUSTAND STORE VALUE
    const result = MOCK_RESULTS.find((r) => r.place_id === placeId);
    if (!result) return null;

    const sections = toDisplaySections(result);

    return (
        <div className="flex flex-col gap-8">
            <div className="flex items-center gap-3">
                <button
                    onClick={onBack}
                    className="flex items-center gap-1.5 text-white/50 hover:text-white transition-colors text-sm"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                </button>
            </div>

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
    onSelectResult,
}: {
    onBack: () => void;
    onSelectResult: (placeId: string) => void;
}) {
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

            <div className="rounded-2xl bg-lighterBg border border-white/10 overflow-hidden">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b border-white/10">
                            <th className="text-left text-white/40 font-medium px-5 py-3.5">Restaurant</th>
                            <th className="text-left text-white/40 font-medium px-5 py-3.5 hidden sm:table-cell">Address</th>
                            <th className="text-right text-white/40 font-medium px-5 py-3.5">Score</th>
                            <th className="text-right text-white/40 font-medium px-5 py-3.5 hidden md:table-cell">Eligibility</th>
                        </tr>
                    </thead>
                    <tbody>
                        {MOCK_RESULTS.map((r, i) => (
                            <tr
                                key={r.place_id}
                                onClick={() => onSelectResult(r.place_id)}
                                className={`cursor-pointer hover:bg-white/5 transition-colors ${i !== MOCK_RESULTS.length - 1 ? "border-b border-white/10" : ""}`}
                            >
                                <td className="px-5 py-4 text-white font-medium">{r.name}</td>
                                <td className="px-5 py-4 text-white/40 hidden sm:table-cell">{r.address}</td>
                                <td className="px-5 py-4 text-right">
                                    <span
                                        className="font-bold"
                                        style={{ color: valueToColor(r.score) }}
                                    >
                                        {r.score}
                                    </span>
                                </td>
                                <td className="px-5 py-4 text-right hidden md:table-cell">
                                    <span
                                        className="text-xs font-semibold px-2.5 py-1 rounded-full border"
                                        style={{
                                            color: valueToColor(r.score),
                                            borderColor: valueToColor(r.score),
                                            backgroundColor: `${valueToColor(r.score)}18`,
                                        }}
                                    >
                                        {scoreToLabel(r.score)}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SalesPage() {
    const [view, setView] = useState<View>("search");
    const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);

    function handleSelectResult(placeId: string) {
        setSelectedPlaceId(placeId);
        setView("result");
    }

    function handleBack() {
        setView("search");
        setSelectedPlaceId(null);
    }

    return (
        <div className="w-full min-h-screen bg-primaryBg text-white px-4 sm:px-6 lg:px-8 py-6">
            {view === "search" && (
                <SearchView
                    onSelectResult={handleSelectResult}
                    onTableView={() => setView("table")}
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
                    onSelectResult={handleSelectResult}
                />
            )}
        </div>
    );
}
