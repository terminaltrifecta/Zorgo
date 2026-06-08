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
})

export type TextFieldProps = z.infer<typeof TextFieldSchema>

// fieldId omitted from the parsed type since it's always passed explicitly
export type TextFieldInput = Partial<z.infer<typeof TextFieldSchema>> & {
    fieldId: string
    inputRef?: RefObject<HTMLInputElement | null>
}