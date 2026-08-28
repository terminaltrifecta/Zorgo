// Form/interfaces.ts
import { RefObject } from "react"
import { z } from "zod"

// every field extends field schema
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

// number field
export const NumberFieldSchema = FieldSchema.extend({
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().default(1),
})
export type NumberFieldProps = z.infer<typeof NumberFieldSchema>

// time field
export const TimeFieldSchema = FieldSchema.extend({
    min: z.string().optional(),
    max: z.string().default("23:59"),
})
export type TimeFieldProps = z.infer<typeof TimeFieldSchema>


// text field
export const TextFieldSchema = FieldSchema.extend({
    maxLength: z.number().default(256),
    validate: z.any(),
    sanitize: z.any(),
    min: z.string().optional(),
    max: z.string().optional(),
    // renders a <textarea>, and admits newlines through sanitize and validate
    multiline: z.boolean().default(false),
    rows: z.number().default(5),
})


export type TextFieldProps = z.infer<typeof TextFieldSchema>

// fieldId omitted from the parsed type since it's always passed explicitly
export type TextFieldInput = Partial<z.infer<typeof TextFieldSchema>> & {
    fieldId: string
    inputRef?: RefObject<HTMLInputElement | null>
}

// clickable field
export const ClickableSchema = FieldSchema.extend({
    minSelections: z.number().default(1),
    maxSelections: z.union([z.number(), z.literal(Infinity)]).default(1),
    tooFewText: z.string().optional(),
    tooManyText: z.string().optional(),
    options: z.array(z.object({
        label: z.string(),
        value: z.string(),
        sublabel: z.string().optional(),
        description: z.string().optional(),
        disabled: z.boolean().optional().default(false),  // optional() before default()
    })).min(1),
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

// Omit<..., "options"> so the override below is the only `options` in the type;
// left in, the Partial's output-typed copy intersects with it and still demands
// `disabled`.
export type ClickableInput = Omit<Partial<z.infer<typeof ClickableSchema>>, "options"> & {
    fieldId: string
    // z.input, not z.infer: `disabled` has a default, so the parsed *output* has
    // it required. Typing the prop as the output made every caller pass
    // `disabled: false` on every option to satisfy a field the schema fills in.
    options: z.input<typeof ClickableSchema>["options"]
}
