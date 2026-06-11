// Form/interfaces.ts
import { RefObject } from "react"
import { z } from "zod"

// ─── Field schema ──────────────────────────────────────────────────────────────
// z.default() handles prop defaults at runtime.
// z.infer<> gives you the TypeScript type for free — no separate interface needed.

export const FieldSchema = z.object({
    inputType: z.enum(["text", "number", "date", "time"]).default("text"),
    fieldId: z.string(),
    label: z.string().optional(),
    placeholder: z.string().optional(),
    autoCompleteType: z.string().optional(),
    requiredText: z.string().default("Required."),
    required: z.boolean().default(true),
    showLabel: z.boolean().default(true),
    showError: z.boolean().default(true),
    disabled: z.boolean().default(false),
    fieldClassName: z.string().default("flex-1"),
    containerClassName: z.string().default("flex flex-col"),
    fieldLabelClassName: z.string().default("flex-1"),
    fieldErrorClassName: z.string().default("flex-1"),
    fieldAsteriskClassName: z.string().default("text-red-500"),
    initialValue: z.unknown().optional(),
})

export type FieldProps<T = unknown> = Omit<z.infer<typeof FieldSchema>, "initialValue"> & {
    initialValue?: T
}

export const NumberFieldSchema = FieldSchema.extend({
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().default(1),
})
export type NumberFieldProps = z.infer<typeof NumberFieldSchema>

export const TimeFieldSchema = FieldSchema.extend({
    min: z.string().optional(),
    max: z.string().default("23:59"),
})
export type TimeFieldProps = z.infer<typeof TimeFieldSchema>

// Form/interfaces.ts

export const TextFieldSchema = FieldSchema.extend({
    maxLength: z.number().default(256),
    validate: z.any(),
    sanitize: z.any(),
    min: z.string().optional(),
    max: z.string().optional(),
})

export const ClickableSchema = FieldSchema.extend({
    minSelections: z.number().default(1),
    maxSelections: z.union([z.number(), z.literal(Infinity)]).default(1),
    tooFewText: z.string().optional(),
    tooManyText: z.string().optional(),
    options: z.array(z.object({
        label: z.string(),
        value: z.string(),
        sublabel: z.string().optional(),
        disabled: z.boolean().optional().default(false),  // optional() before default()
    })).min(1),
    // mirrors the className pattern from FieldSchema
    optionClassName: z.string().default(
        "flex items-center gap-3 px-4 py-3 rounded-lg border border-stone-200 cursor-pointer select-none transition-colors duration-150 hover:border-stone-300"
    ),
    optionActiveClassName: z.string().default(
        "border-blue-500 bg-blue-50"
    ),
    optionLabelClassName: z.string().default("text-sm font-semibold text-stone-600"),
    optionActiveLabelClassName: z.string().default("text-sm font-semibold text-blue-500"),
    optionSublabelClassName: z.string().default("text-sm text-stone-400 shrink-0 ml-auto"),
    inputClassName: z.string().default("w-4 h-4 shrink-0 accent-blue-500"),
})

export type ClickableInput = Partial<z.infer<typeof ClickableSchema>> & {
    fieldId: string
    options: z.infer<typeof ClickableSchema>["options"]
}

export type TextFieldProps = z.infer<typeof TextFieldSchema>

// fieldId omitted from the parsed type since it's always passed explicitly
export type TextFieldInput = Partial<z.infer<typeof TextFieldSchema>> & {
    fieldId: string
    inputRef?: RefObject<HTMLInputElement | null>
}