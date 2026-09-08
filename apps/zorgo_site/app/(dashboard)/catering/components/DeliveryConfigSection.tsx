"use client";

import { Button, Input } from "@headlessui/react";
import { twMerge } from "tailwind-merge";

// ponytail: delivery is no longer catering-only — DeliveryConfig now carries a
// `catering_only` flag, so this belongs in its own settings page rather than under
// catering. Needs a UI control for catering_only too; until then it can only be set
// directly in franchise_feature_config. Move out of (dashboard)/catering when touched.
export type DeliveryConfigSectionProps = {
    doesDeliver: boolean;
    onDoesDeliverChange: (value: boolean) => void;
    doesDeliverToggleDisabled?: boolean;
    deliveryFeeDollars: string;
    maxRadiusMiles: string;
    deliveryMinutes: string;
    dollarsPerMileDollars: string;
    deliveryFeeDollarsError?: string;
    maxRadiusMilesError?: string;
    deliveryMinutesError?: string;
    dollarsPerMileDollarsError?: string;
    onDeliveryFeeDollarsChange: (value: string) => void;
    onMaxRadiusMilesChange: (value: string) => void;
    onDeliveryMinutesChange: (value: string) => void;
    onDollarsPerMileDollarsChange: (value: string) => void;
    onSave: () => void;
    saving: boolean;
    canSave: boolean;
};

export function DeliveryConfigSection({
    doesDeliver,
    onDoesDeliverChange,
    doesDeliverToggleDisabled,
    deliveryFeeDollars,
    maxRadiusMiles,
    deliveryMinutes,
    dollarsPerMileDollars,
    deliveryFeeDollarsError,
    maxRadiusMilesError,
    deliveryMinutesError,
    dollarsPerMileDollarsError,
    onDeliveryFeeDollarsChange,
    onMaxRadiusMilesChange,
    onDeliveryMinutesChange,
    onDollarsPerMileDollarsChange,
    onSave,
    saving,
    canSave,
}: DeliveryConfigSectionProps) {
    const gated = !doesDeliver;

    return (
        <section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
            <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                    Catering delivery
                </h2>
                <p className="text-white/60 text-sm mt-1">
                    Whether you deliver catering and how fees are calculated.
                </p>
            </div>

            <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-white/60">
                    Offer delivery
                </span>
                <button
                    type="button"
                    disabled={doesDeliverToggleDisabled}
                    onClick={() => onDoesDeliverChange(!doesDeliver)}
                    className={twMerge(
                        "h-12 w-24 rounded-full p-1 border transition-colors text-left",
                        doesDeliverToggleDisabled &&
                            "opacity-50 cursor-not-allowed",
                        doesDeliver
                            ? "bg-white border-white"
                            : "bg-lighterBg/60 border-white/10",
                    )}
                    aria-pressed={doesDeliver}
                >
                    <span
                        className={twMerge(
                            "block h-10 w-10 rounded-full shadow-md transition-transform",
                            doesDeliver
                                ? "translate-x-12 bg-primaryBg"
                                : "translate-x-0 bg-white/30",
                        )}
                    />
                </button>
                <p className="text-white/50 text-xs">
                    {doesDeliver ? "Delivery is on" : "Delivery is off"}
                </p>
            </div>

            <div
                className={twMerge(
                    "flex flex-col gap-5 rounded-xl border border-white/5 p-4 transition-opacity",
                    gated && "opacity-40 pointer-events-none select-none",
                )}
            >
                {gated && (
                    <p className="text-white/50 text-sm -mt-1 mb-1">
                        Turn on delivery to configure fees and distance.
                    </p>
                )}

                <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium text-white/60">
                        Delivery fee (USD)
                    </label>
                    <Input
                        type="text"
                        inputMode="decimal"
                        disabled={gated}
                        value={deliveryFeeDollars}
                        onChange={(e) =>
                            onDeliveryFeeDollarsChange(e.target.value)
                        }
                        className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors disabled:cursor-not-allowed"
                        placeholder="0.00"
                    />
                    {deliveryFeeDollarsError && (
                        <p className="text-red-200/90 text-sm">
                            {deliveryFeeDollarsError}
                        </p>
                    )}
                </div>

                <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium text-white/60">
                        Max delivery radius (miles)
                    </label>
                    <Input
                        type="text"
                        inputMode="numeric"
                        disabled={gated}
                        value={maxRadiusMiles}
                        onChange={(e) =>
                            onMaxRadiusMilesChange(e.target.value)
                        }
                        className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors disabled:cursor-not-allowed"
                        placeholder="e.g. 15"
                    />
                    {maxRadiusMilesError && (
                        <p className="text-red-200/90 text-sm">
                            {maxRadiusMilesError}
                        </p>
                    )}
                </div>

                <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium text-white/60">
                        Quoted delivery time (minutes)
                    </label>
                    <Input
                        type="text"
                        inputMode="numeric"
                        disabled={gated}
                        value={deliveryMinutes}
                        onChange={(e) => onDeliveryMinutesChange(e.target.value)}
                        className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors disabled:cursor-not-allowed"
                        placeholder="Defaults to 45"
                    />
                    {deliveryMinutesError && (
                        <p className="text-red-200/90 text-sm">
                            {deliveryMinutesError}
                        </p>
                    )}
                </div>

                <div className="flex flex-col gap-2">
                    <label className="text-sm font-medium text-white/60">
                        Surcharge per mile (USD / mile)
                    </label>
                    <Input
                        type="text"
                        inputMode="decimal"
                        disabled={gated}
                        value={dollarsPerMileDollars}
                        onChange={(e) =>
                            onDollarsPerMileDollarsChange(e.target.value)
                        }
                        className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors disabled:cursor-not-allowed"
                        placeholder="0.00"
                    />
                    {dollarsPerMileDollarsError && (
                        <p className="text-red-200/90 text-sm">
                            {dollarsPerMileDollarsError}
                        </p>
                    )}
                </div>
            </div>

            <div>
                <Button
                    type="button"
                    onClick={onSave}
                    disabled={!canSave || saving}
                    className={[
                        "inline-flex items-center justify-center rounded-full px-5 py-3 font-semibold shadow-lg transition-all",
                        canSave && !saving
                            ? "bg-white text-primaryBg hover:opacity-90"
                            : "bg-white/20 text-white/50 cursor-not-allowed",
                    ].join(" ")}
                >
                    {saving ? "Saving…" : "Save delivery settings"}
                </Button>
            </div>
        </section>
    );
}
