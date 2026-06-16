"use client";

import { Button, Input } from "@headlessui/react";
import { twMerge } from "tailwind-merge";

export type CateringConfigSectionProps = {
    doesCater: boolean;
    onDoesCaterChange: (value: boolean) => void;
    doesCaterToggleDisabled?: boolean;
    notificationEmail: string;
    minimumNoticeHours: string;
    minimumPeople: string;
    minimumPriceDollars: string;
    notificationEmailError?: string;
    minimumNoticeHoursError?: string;
    minimumPeopleError?: string;
    minimumPriceDollarsError?: string;
    onNotificationEmailChange: (value: string) => void;
    onMinimumNoticeHoursChange: (value: string) => void;
    onMinimumPeopleChange: (value: string) => void;
    onMinimumPriceDollarsChange: (value: string) => void;
    onSave: () => void;
    saving: boolean;
    canSave: boolean;
};

export function CateringConfigSection({
    doesCater,
    onDoesCaterChange,
    doesCaterToggleDisabled,
    notificationEmail,
    minimumNoticeHours,
    minimumPeople,
    minimumPriceDollars,
    notificationEmailError,
    minimumNoticeHoursError,
    minimumPeopleError,
    minimumPriceDollarsError,
    onNotificationEmailChange,
    onMinimumNoticeHoursChange,
    onMinimumPeopleChange,
    onMinimumPriceDollarsChange,
    onSave,
    saving,
    canSave,
}: CateringConfigSectionProps) {
    return (
        <section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-darkerBg/40 p-6 sm:p-8">
            <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                    Catering rules
                </h2>
                <p className="text-white/60 text-sm mt-1">
                    Lead time, minimum order size, and minimum subtotal for
                    catering.
                </p>
            </div>

            <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-white/60">
                    Offer catering at this franchise
                </span>
                <button
                    type="button"
                    disabled={doesCaterToggleDisabled}
                    onClick={() => onDoesCaterChange(!doesCater)}
                    className={twMerge(
                        "h-12 w-24 rounded-full p-1 border transition-colors text-left",
                        doesCaterToggleDisabled && "opacity-50 cursor-not-allowed",
                        doesCater
                            ? "bg-white border-white"
                            : "bg-lighterBg/60 border-white/10",
                    )}
                    aria-pressed={doesCater}
                >
                    <span
                        className={twMerge(
                            "block h-10 w-10 rounded-full shadow-md transition-transform",
                            doesCater
                                ? "translate-x-12 bg-primaryBg"
                                : "translate-x-0 bg-white/30",
                        )}
                    />
                </button>
                <p className="text-white/50 text-xs">
                    {doesCater ? "Catering is on" : "Catering is off"}
                </p>
            </div>

            <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-white/60">
                    Notification email
                </label>
                <Input
                    type="email"
                    value={notificationEmail}
                    onChange={(e) => onNotificationEmailChange(e.target.value)}
                    className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                    placeholder="Leave blank to use the default"
                />
                {notificationEmailError && (
                    <p className="text-red-200/90 text-sm">
                        {notificationEmailError}
                    </p>
                )}
            </div>

            <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-white/60">
                    Minimum notice (hours)
                </label>
                <Input
                    type="text"
                    inputMode="numeric"
                    value={minimumNoticeHours}
                    onChange={(e) => onMinimumNoticeHoursChange(e.target.value)}
                    className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                    placeholder="e.g. 48"
                />
                {minimumNoticeHoursError && (
                    <p className="text-red-200/90 text-sm">
                        {minimumNoticeHoursError}
                    </p>
                )}
            </div>

            <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-white/60">
                    Minimum people (optional)
                </label>
                <Input
                    type="text"
                    inputMode="numeric"
                    value={minimumPeople}
                    onChange={(e) => onMinimumPeopleChange(e.target.value)}
                    className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                    placeholder="Leave blank for no minimum"
                />
                {minimumPeopleError && (
                    <p className="text-red-200/90 text-sm">
                        {minimumPeopleError}
                    </p>
                )}
            </div>

            <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-white/60">
                    Minimum order total (USD)
                </label>
                <Input
                    type="text"
                    inputMode="decimal"
                    value={minimumPriceDollars}
                    onChange={(e) =>
                        onMinimumPriceDollarsChange(e.target.value)
                    }
                    className="w-full max-w-md rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                    placeholder="0.00 — leave blank for none"
                />
                {minimumPriceDollarsError && (
                    <p className="text-red-200/90 text-sm">
                        {minimumPriceDollarsError}
                    </p>
                )}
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
                    {saving ? "Saving…" : "Save catering rules"}
                </Button>
            </div>
        </section>
    );
}
