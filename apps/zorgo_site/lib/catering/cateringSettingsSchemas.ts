import { z } from "zod";
import type { FranchiseFeatureConfig } from "@zorgo/universal/franchiseFeatureConfigs";
import {
    parseDollarsInputToCents,
    solveMidpointAndSteepness,
} from "@/lib/catering/logisticBulkDiscount";

type BulkFormInput = {
    bulkEnabled: boolean;
    maxPctOff: string;
    nStart: string;
    nEnd: string;
    previewBasePriceDollars: string;
};

type BulkEnabledSubmit = {
    bulkEnabled: true;
    maximum_percent_off: number;
    steepness: number;
    midpoint: number;
    maxPctOff: number;
    nStart: number;
    nEnd: number;
    previewBaseCents: number;
};

type BulkDisabledSubmit = {
    bulkEnabled: false;
};

function parseIntegerString(raw: string): number | null {
    const trimmed = raw.trim();
    if (trimmed === "" || !/^-?\d+$/.test(trimmed)) {
        return null;
    }

    const value = Number.parseInt(trimmed, 10);
    return Number.isSafeInteger(value) ? value : null;
}

function addCustomIssue(
    ctx: z.RefinementCtx,
    path: keyof BulkFormInput,
    message: string,
) {
    ctx.addIssue({
        code: "custom",
        path: [path],
        message,
    });
}

function optionalIntegerField(message: string) {
    return z.string().transform((raw, ctx) => {
        const trimmed = raw.trim();
        if (trimmed === "") return null;

        const value = parseIntegerString(trimmed);
        if (value === null) {
            ctx.issues.push({
                code: "custom",
                message,
                input: raw,
            });
            return z.NEVER;
        }

        return value;
    });
}

function requiredIntegerField(message: string, min?: number) {
    return z.string().transform((raw, ctx) => {
        const value = parseIntegerString(raw);
        if (value === null) {
            ctx.issues.push({
                code: "custom",
                message,
                input: raw,
            });
            return z.NEVER;
        }

        if (min !== undefined && value < min) {
            ctx.issues.push({
                code: "custom",
                message,
                input: raw,
            });
            return z.NEVER;
        }

        return value;
    });
}

function optionalMoneyField(message: string, { positive = false } = {}) {
    return z.string().transform((raw, ctx) => {
        const trimmed = raw.trim();
        if (trimmed === "") return null;

        const cents = parseDollarsInputToCents(trimmed);
        if (cents === null || (positive && cents <= 0)) {
            ctx.issues.push({
                code: "custom",
                message,
                input: raw,
            });
            return z.NEVER;
        }

        return cents;
    });
}

export function parseBulkInputs(values: BulkFormInput) {
    if (!values.bulkEnabled) {
        return { ok: true as const, data: { bulkEnabled: false as const } };
    }

    const pct = parseIntegerString(values.maxPctOff);
    if (pct === null || pct < 1 || pct > 99) {
        return {
            ok: false as const,
            issues: [
                {
                    path: "maxPctOff" as const,
                    message: "Enter a percent from 1 to 99.",
                },
            ],
        };
    }

    const nStart = parseIntegerString(values.nStart);
    if (nStart === null || nStart < 1) {
        return {
            ok: false as const,
            issues: [
                {
                    path: "nStart" as const,
                    message: "Enter a guest count of at least 1.",
                },
            ],
        };
    }

    const nEnd = parseIntegerString(values.nEnd);
    if (nEnd === null || nEnd < 1) {
        return {
            ok: false as const,
            issues: [
                {
                    path: "nEnd" as const,
                    message: "Enter a guest count of at least 1.",
                },
            ],
        };
    }

    if (nEnd <= nStart) {
        return {
            ok: false as const,
            issues: [
                {
                    path: "nEnd" as const,
                    message: "End headcount must be greater than the start headcount.",
                },
            ],
        };
    }

    const previewBaseCents = parseDollarsInputToCents(
        values.previewBasePriceDollars.trim(),
    );
    if (previewBaseCents === null || previewBaseCents <= 0) {
        return {
            ok: false as const,
            issues: [
                {
                    path: "previewBasePriceDollars" as const,
                    message: "Enter an example list price greater than zero.",
                },
            ],
        };
    }

    const floorMultiplier = 1 - pct / 100;
    const solved = solveMidpointAndSteepness({
        m: floorMultiplier,
        nStart,
        nEnd,
    });

    if (!solved) {
        return {
            ok: false as const,
            issues: [
                {
                    path: "nEnd" as const,
                    message:
                        "These values cannot produce a volume curve. Try a wider guest range or a lower percent.",
                },
            ],
        };
    }

    return {
        ok: true as const,
        data: {
            bulkEnabled: true as const,
            maximum_percent_off: 1 - floorMultiplier,
            steepness: solved.r,
            midpoint: Math.round(solved.t),
            maxPctOff: pct,
            nStart,
            nEnd,
            previewBaseCents,
        },
    };
}

export const cateringFormSchema = z
    .object({
        doesCater: z.boolean(),
        noticeHours: requiredIntegerField(
            "Enter a whole number of at least 1 hour.",
            1,
        ),
        minPeople: optionalIntegerField("Enter a whole number or leave blank."),
        minPriceDollars: optionalMoneyField(
            "Enter a valid dollar amount or leave blank.",
        ),
        notificationEmails: z
            .array(
                z.object({
                    email: z.string(),
                    location_id: z.number().nullable(),
                }),
            )
            .transform((rows) => rows.filter((r) => r.email.trim() !== ""))
            .pipe(
                z.array(
                    z.object({
                        email: z.string().email("Enter a valid email address."),
                        location_id: z.number().nullable(),
                    }),
                ),
            ),
    })
    .transform(
        (values): FranchiseFeatureConfig<"catering"> => ({
            does_cater: values.doesCater,
            minimum_notice_hours: values.noticeHours,
            minimum_people_required: values.minPeople,
            minimum_price: values.minPriceDollars,
            notification_emails: values.notificationEmails.length
                ? values.notificationEmails.map((r) => ({
                      email: r.email.trim(),
                      location_id: r.location_id,
                  }))
                : null,
        }),
    );

export const deliveryFormSchema = z
    .object({
        doesDeliver: z.boolean(),
        deliveryFeeDollars: optionalMoneyField(
            "Enter a valid dollar amount or leave blank.",
        ),
        maxRadiusMiles: optionalIntegerField(
            "Enter a whole number of miles or leave blank.",
        ),
        centsPerMileDollars: optionalMoneyField(
            "Enter a valid dollar amount or leave blank.",
        ),
        deliveryMinutes: optionalIntegerField(
            "Enter a whole number of minutes or leave blank.",
        ),
    })
    .transform(
        (values): FranchiseFeatureConfig<"delivery"> => ({
            does_deliver: values.doesDeliver,
            delivery_fee_cents: values.deliveryFeeDollars,
            max_delivery_radius_miles: values.maxRadiusMiles,
            cents_per_mile: values.centsPerMileDollars,
            delivery_minutes: values.deliveryMinutes,
        }),
    );

export const bulkFormSchema = z
    .object({
        bulkEnabled: z.boolean(),
        maxPctOff: z.string(),
        nStart: z.string(),
        nEnd: z.string(),
        previewBasePriceDollars: z.string(),
    })
    .superRefine((values, ctx) => {
        const parsed = parseBulkInputs(values);
        if (parsed.ok) return;

        for (const issue of parsed.issues) {
            addCustomIssue(ctx, issue.path, issue.message);
        }
    })
    .transform(
        (values): BulkEnabledSubmit | BulkDisabledSubmit => {
            const parsed = parseBulkInputs(values);
            return parsed.ok ? parsed.data : { bulkEnabled: false };
        },
    );

export type CateringFormValues = z.input<typeof cateringFormSchema>;
export type CateringFormSubmit = FranchiseFeatureConfig<"catering">;

export type DeliveryFormValues = z.input<typeof deliveryFormSchema>;
export type DeliveryFormSubmit = FranchiseFeatureConfig<"delivery">;

export type BulkFormValues = z.input<typeof bulkFormSchema>;
export type BulkFormSubmit = z.output<typeof bulkFormSchema>;
