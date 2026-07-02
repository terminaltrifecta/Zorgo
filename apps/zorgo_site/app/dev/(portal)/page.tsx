"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, TrendingUp, ChevronRight, RefreshCw, ChevronDown, Check, CalendarClock } from "lucide-react";
import dynamic from "next/dynamic";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import type { PlaceSelection } from "./components/PlacesAutocomplete";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";

dayjs.extend(utc);
dayjs.extend(timezone);

// Meetings are entered and shown in Eastern time (handles EST/EDT via DST), stored as UTC ISO.
const MEETING_TZ = "America/New_York";

const PlacesAutocomplete = dynamic(
    () => import("./components/PlacesAutocomplete").then((m) => m.PlacesAutocomplete),
    { ssr: false }
);
import {
    scoreToLabel,
    valueToColor,
    toDisplaySections,
    LEAD_STATUSES,
    LEAD_STATUS_LABEL,
    LEAD_STATUS_COLOR,
    type DisplaySection,
    type BaseTip,
    type LeadStatus,
} from "@zorgo";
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

// ─── Status Control ───────────────────────────────────────────────────────────

// Themed time picker using plain text boxes (hour / minute) + an AM/PM toggle, to avoid the
// native <input type="time"> blue segment highlights. Works in 24h "HH:mm" strings.
function TimeSelect({ value, onChange }: { value: string; onChange: (hhmm: string) => void }) {
    const [h24, m] = value.split(":").map((n) => parseInt(n, 10));
    const ampm = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;

    // Local draft strings so partial typing (e.g. clearing the box) feels natural.
    const [hStr, setHStr] = useState(String(h12));
    const [mStr, setMStr] = useState(String(m).padStart(2, "0"));

    // Re-sync the boxes when the underlying value changes (e.g. picking another day).
    useEffect(() => {
        setHStr(String(h12));
        setMStr(String(m).padStart(2, "0"));
    }, [h12, m]);

    const emit = (nextH12: number, nextMin: number, nextAmPm: string) => {
        let hour = nextH12 % 12;
        if (nextAmPm === "PM") hour += 12;
        onChange(`${String(hour).padStart(2, "0")}:${String(nextMin).padStart(2, "0")}`);
    };

    const commitHour = () => {
        const n = Math.min(12, Math.max(1, parseInt(hStr, 10) || h12));
        setHStr(String(n));
        emit(n, m, ampm);
    };
    const commitMinute = () => {
        const n = Math.min(59, Math.max(0, parseInt(mStr, 10) || 0));
        setMStr(String(n).padStart(2, "0"));
        emit(h12, n, ampm);
    };

    const boxCls =
        "w-9 h-8 text-center text-xs bg-lighterBg border border-white/10 rounded-lg text-white/80 outline-none focus:border-white/30 [color-scheme:dark]";

    return (
        <div className="flex items-center gap-1 ml-auto">
            <input
                type="text"
                inputMode="numeric"
                value={hStr}
                onChange={(e) => setHStr(e.target.value.replace(/\D/g, "").slice(0, 2))}
                onBlur={commitHour}
                onKeyDown={(e) => e.key === "Enter" && commitHour()}
                className={boxCls}
                aria-label="Hour"
            />
            <span className="text-white/40 text-xs">:</span>
            <input
                type="text"
                inputMode="numeric"
                value={mStr}
                onChange={(e) => setMStr(e.target.value.replace(/\D/g, "").slice(0, 2))}
                onBlur={commitMinute}
                onKeyDown={(e) => e.key === "Enter" && commitMinute()}
                className={boxCls}
                aria-label="Minute"
            />
            <button
                type="button"
                onClick={() => emit(h12, m, ampm === "AM" ? "PM" : "AM")}
                className="h-8 px-2.5 text-xs bg-lighterBg border border-white/10 rounded-lg text-white/80 hover:border-white/30 transition-colors"
            >
                {ampm}
            </button>
        </div>
    );
}

// Calendar + time popover for a meeting, all in Eastern time. `value` is a stored UTC ISO
// string; `onChange` receives a UTC ISO string (or null when cleared).
function MeetingPicker({ value, onChange }: { value: string | null; onChange: (iso: string | null) => void }) {
    const et = value ? dayjs.utc(value).tz(MEETING_TZ) : null;
    const [open, setOpen] = useState(false);
    // Time-of-day in ET, defaults to 9:00 AM until a meeting has one.
    const time = et ? et.format("HH:mm") : "09:00";
    // A local-midnight Date for the picked ET day, so the calendar highlights the right cell.
    const selectedDay = et ? new Date(et.year(), et.month(), et.date()) : undefined;

    const commit = (day: Date | undefined, hhmm: string) => {
        if (!day) return;
        const iso = dayjs
            .tz(`${dayjs(day).format("YYYY-MM-DD")} ${hhmm}`, MEETING_TZ)
            .toISOString();
        onChange(iso);
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-white/15 text-white/70 hover:border-white/30 hover:text-white whitespace-nowrap transition-colors">
                    <CalendarClock className="w-3.5 h-3.5" />
                    {et ? `${et.format("MMM D, h:mm A")} ET` : "Set time"}
                </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0 bg-darkerBg border-white/10 text-white [color-scheme:dark]">
                <Calendar
                    mode="single"
                    selected={selectedDay}
                    onSelect={(day) => commit(day, time)}
                    showOutsideDays={false}
                    initialFocus
                    classNames={{
                        weekday: "text-white/40 w-9 font-normal text-[0.8rem] flex items-center justify-center",
                        selected: "[&>button]:bg-white [&>button]:text-black [&>button:hover]:bg-white [&>button:hover]:text-black rounded-md",
                        today: "[&>button]:bg-white/10 [&>button]:text-white rounded-md",
                    }}
                />
                <div className="flex items-center gap-2 border-t border-white/10 p-3">
                    <span className="text-white/50 text-xs">Time (ET)</span>
                    <TimeSelect value={time} onChange={(hhmm) => commit(selectedDay ?? new Date(), hhmm)} />
                </div>
            </PopoverContent>
        </Popover>
    );
}

const statusBadgeStyle = (status: LeadStatus) => {
    const color = LEAD_STATUS_COLOR[status];
    return { color, borderColor: color, backgroundColor: `${color}18` };
};

function formatDriveTime(seconds: number | null): string | null {
    if (seconds == null) return null;
    const mins = Math.round(seconds / 60);
    if (mins < 60) return `${mins} min away`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h} hr ${m} min away` : `${h} hr away`;
}

function DriveTime({ seconds }: { seconds: number | null }) {
    const text = formatDriveTime(seconds);
    return text ? <span className="text-white/30 text-xs">{text}</span> : null;
}

function StatusControl({ record }: { record: SalesRecord }) {
    const setStatus = FranchiseSalesStore((s) => s.setStatus);

    const badge = (
        <span
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap cursor-pointer"
            style={statusBadgeStyle(record.status)}
        >
            {LEAD_STATUS_LABEL[record.status]}
            {record.id != null && <ChevronDown className="w-3 h-3" />}
        </span>
    );

    // Not yet persisted (no id) — read-only badge.
    if (record.id == null) return badge;
    const id = record.id;

    return (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>{badge}</DropdownMenuTrigger>
                <DropdownMenuContent className="w-48 bg-darkerBg border-white/10 p-1 shadow-lg">
                    {LEAD_STATUSES.map((s) => (
                        <DropdownMenuItem
                            key={s}
                            onClick={() => setStatus(id, s, s === "meeting_scheduled" ? record.meeting_at : null)}
                            className="text-white/80 hover:bg-white/10 rounded-md gap-2"
                        >
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: LEAD_STATUS_COLOR[s] }} />
                            {LEAD_STATUS_LABEL[s]}
                            {record.status === s && <Check className="w-3.5 h-3.5 ml-auto text-white/60" />}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
            {record.status === "meeting_scheduled" && (
                <MeetingPicker
                    value={record.meeting_at}
                    onChange={(iso) => setStatus(id, "meeting_scheduled", iso)}
                />
            )}
        </div>
    );
}

// ─── Search View ─────────────────────────────────────────────────────────────

function SearchView({
    onSelectResult,
    onTableView,
}: {
    onSelectResult: (selection: PlaceSelection) => void;
    onTableView: () => void;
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

            <PlacesAutocomplete onSelect={onSelectResult} />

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
                            // div (not button) so the status dropdown + datetime input nest validly
                            <div
                                key={r.place_id}
                                role="button"
                                tabIndex={0}
                                onClick={() => onSelectResult({ placeId: r.place_id, name: r.name, address: r.address })}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") onSelectResult({ placeId: r.place_id, name: r.name, address: r.address });
                                }}
                                className="w-full flex items-center justify-between rounded-xl bg-lighterBg border border-white/10 px-4 py-3.5 hover:border-white/30 transition-colors group cursor-pointer"
                            >
                                <div className="flex flex-col items-start gap-0.5">
                                    <span className="text-white text-sm font-medium">{r.name}</span>
                                    {r.owner?.name && r.owner.name !== r.name && (
                                        <span className="text-white/40 text-xs">{r.owner.name}</span>
                                    )}
                                    <DriveTime seconds={r.drive_seconds} />
                                </div>
                                <div className="flex items-center gap-3 flex-shrink-0">
                                    <StatusControl record={r} />
                                    <span
                                        className="text-xs font-bold"
                                        style={{ color: valueToColor(r.score) }}
                                    >
                                        {r.score}
                                    </span>
                                    <ChevronRight className="w-4 h-4 text-white/30 group-hover:text-white/60 transition-colors" />
                                </div>
                            </div>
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
            <div className="flex items-center justify-between">
                {backButton}
                <button
                    onClick={() => FranchiseSalesStore.getState().assess(placeId, result.name, result.address, true)}
                    className="flex items-center gap-1.5 text-white/50 hover:text-white transition-colors text-sm"
                >
                    <RefreshCw className="w-4 h-4" />
                    Re-assess
                </button>
            </div>

            <div className="flex flex-col gap-2">
                <h2 className="text-2xl font-semibold tracking-tight">{result.name}</h2>
                <p className="text-white/40 text-sm">{result.address}</p>
                <DriveTime seconds={result.drive_seconds} />
                <div className="pt-1">
                    <StatusControl record={result} />
                </div>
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
                                    <th className="text-left text-white/40 font-medium px-5 py-3.5">Status</th>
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
                                                <DriveTime seconds={r.drive_seconds} />
                                            </div>
                                        </td>
                                        <td className="px-5 py-4">
                                            <StatusControl record={r} />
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

export default function SalesPage() {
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
