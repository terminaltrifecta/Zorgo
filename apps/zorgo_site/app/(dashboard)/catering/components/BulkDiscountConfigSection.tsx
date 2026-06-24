"use client";

import { Button, Input } from "@headlessui/react";
import { twMerge } from "tailwind-merge";
import {
    BulkDiscountCurveChart,
    type BulkDiscountChartPoint,
} from "./BulkDiscountCurveChart";

export type BulkDiscountConfigSectionProps = {
    bulkEnabled: boolean;
    onBulkEnabledChange: (value: boolean) => void;
    bulkToggleDisabled?: boolean;
    maxPercentOff: string;
    nStart: string;
    nEnd: string;
    previewBasePriceDollars: string;
    maxPercentOffError?: string;
    nStartError?: string;
    nEndError?: string;
    previewBasePriceDollarsError?: string;
    onMaxPercentOffChange: (value: string) => void;
    onNStartChange: (value: string) => void;
    onNEndChange: (value: string) => void;
    onPreviewBasePriceDollarsChange: (value: string) => void;
    chartSeries: BulkDiscountChartPoint[];
    formatPriceCents: (cents: number) => string;
    onSave: () => void;
    saving: boolean;
    canSave: boolean;
    chartError?: string | null;
};

export function BulkDiscountConfigSection({
    bulkEnabled,
    onBulkEnabledChange,
    bulkToggleDisabled,
    maxPercentOff,
    nStart,
    nEnd,
    previewBasePriceDollars,
    maxPercentOffError,
    nStartError,
    nEndError,
    previewBasePriceDollarsError,
    onMaxPercentOffChange,
    onNStartChange,
    onNEndChange,
    onPreviewBasePriceDollarsChange,
    chartSeries,
    formatPriceCents,
    onSave,
    saving,
    canSave,
    chartError,
}: BulkDiscountConfigSectionProps) {
    return (
        <section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
            <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                    Volume discount (per person)
                </h2>
                <p className="text-white/60 text-sm mt-1">
                    Larger groups can reduce per-person price on catering items
                    that use this curve. The chart uses your example list price
                    below.
                </p>
            </div>

            <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-white/60">
                    Volume discounting
                </span>
                <button
                    type="button"
                    disabled={bulkToggleDisabled}
                    onClick={() => onBulkEnabledChange(!bulkEnabled)}
                    className={twMerge(
                        "h-12 w-24 rounded-full p-1 border transition-colors text-left",
                        bulkToggleDisabled && "opacity-50 cursor-not-allowed",
                        bulkEnabled
                            ? "bg-white border-white"
                            : "bg-lighterBg/60 border-white/10",
                    )}
                    aria-pressed={bulkEnabled}
                >
                    <span
                        className={twMerge(
                            "block h-10 w-10 rounded-full shadow-md transition-transform",
                            bulkEnabled
                                ? "translate-x-12 bg-primaryBg"
                                : "translate-x-0 bg-white/30",
                        )}
                    />
                </button>
                <p className="text-white/50 text-xs">
                    {bulkEnabled ? "Enabled" : "Disabled"}
                </p>
            </div>

            <div
                className={twMerge(
                    "flex flex-col gap-5 transition-opacity",
                    !bulkEnabled && "opacity-40 pointer-events-none select-none",
                )}
            >
                <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium text-white/60">
                        Up to how much can large groups save? (% off list)
                    </label>
                    <Input
                        type="text"
                        inputMode="numeric"
                        disabled={!bulkEnabled}
                        value={maxPercentOff}
                        onChange={(e) => onMaxPercentOffChange(e.target.value)}
                        className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                        placeholder="1–99"
                    />
                    {maxPercentOffError && (
                        <p className="text-red-200/90 text-sm">
                            {maxPercentOffError}
                        </p>
                    )}
                    <p className="text-white/40 text-xs">
                        Example: 25 means up to 25% off the per-person list
                        price at the largest headcounts.
                    </p>
                </div>

                <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium text-white/60">
                        Around how many guests should volume pricing start to kick
                        in?
                    </label>
                    <Input
                        type="text"
                        inputMode="numeric"
                        disabled={!bulkEnabled}
                        value={nStart}
                        onChange={(e) => onNStartChange(e.target.value)}
                        className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                        placeholder="e.g. 20"
                    />
                    {nStartError && (
                        <p className="text-red-200/90 text-sm">{nStartError}</p>
                    )}
                </div>

                <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium text-white/60">
                        Around how many guests should pricing be close to your
                        best volume rate?
                    </label>
                    <Input
                        type="text"
                        inputMode="numeric"
                        disabled={!bulkEnabled}
                        value={nEnd}
                        onChange={(e) => onNEndChange(e.target.value)}
                        className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                        placeholder="e.g. 80"
                    />
                    {nEndError && (
                        <p className="text-red-200/90 text-sm">{nEndError}</p>
                    )}
                </div>

                <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium text-white/60">
                        Example per-person list price for chart (USD)
                    </label>
                    <Input
                        type="text"
                        inputMode="decimal"
                        disabled={!bulkEnabled}
                        value={previewBasePriceDollars}
                        onChange={(e) =>
                            onPreviewBasePriceDollarsChange(e.target.value)
                        }
                        className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                        placeholder="25.00"
                    />
                    {previewBasePriceDollarsError && (
                        <p className="text-red-200/90 text-sm">
                            {previewBasePriceDollarsError}
                        </p>
                    )}
                </div>

                {chartError && bulkEnabled && (
                    <p className="text-amber-200/90 text-sm">{chartError}</p>
                )}

                {bulkEnabled && chartSeries.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-primaryBg/40 p-4">
                        <p className="text-white/60 text-sm mb-3">
                            Per-person price by headcount (preview)
                        </p>
                        <BulkDiscountCurveChart
                            series={chartSeries}
                            formatPriceCents={formatPriceCents}
                        />
                    </div>
                )}
            </div>

            <div>
                <Button
                    type="button"
                    onClick={onSave}
                    disabled={!canSave || saving || !bulkEnabled}
                    className={[
                        "inline-flex items-center justify-center rounded-full px-5 py-3 font-semibold shadow-lg transition-all",
                        canSave && !saving && bulkEnabled
                            ? "bg-white text-primaryBg hover:opacity-90"
                            : "bg-white/20 text-white/50 cursor-not-allowed",
                    ].join(" ")}
                >
                    {saving ? "Saving…" : "Save volume discount"}
                </Button>
            </div>
        </section>
    );
}
