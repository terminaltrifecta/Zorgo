// Form/composites/NameFields.tsx
import { z } from "zod"
import TextField from "../fields/TextField"
import useField from "../hooks/useField"
import { TextFieldSchema } from "../types"


const NameFieldsSchema = TextFieldSchema.extend({
    fieldId: z.string().default("nameFields"),
    outerClassName: z.string().default("flex flex-col md:flex-row w-full gap-4"),
    firstNamePlaceholder: z.string().default("First name"),
    lastNamePlaceholder: z.string().default("Last name"),
    firstNameInitialValue: z.string().default(""),
    lastNameInitialValue: z.string().default(""),
    childClassName: z.string().default("flex flex-col w-full md:flex-1 md:min-w-0"),
})

function NameError({ className }: { className?: string }) {
    const { error: firstError } = useField("firstName")
    const { error: lastError } = useField("lastName")
    const error = firstError ?? lastError
    if (!error) return null
    return <span className={className}>{error}</span>
}

export default function NameFields(raw: Partial<z.infer<typeof NameFieldsSchema>>) {

    const parsed = NameFieldsSchema.parse({
        ...raw,
    })

    // only destructure props that will have overrides
    const {
        outerClassName,
        firstNamePlaceholder,
        lastNamePlaceholder,
        firstNameInitialValue,
        lastNameInitialValue,
        childClassName,
        ...shared
    } = parsed

    return (
        <div className="flex flex-col w-full gap-1">
            <div className={outerClassName}>
                <TextField
                    {...shared}
                    fieldId="firstName"
                    label="First name"
                    placeholder={firstNamePlaceholder}
                    initialValue={firstNameInitialValue}
                    autoCompleteType="given-name"
                    containerClassName={childClassName}
                    showError={false}
                />
                <TextField
                    {...shared}
                    fieldId="lastName"
                    label="Last name"
                    placeholder={lastNamePlaceholder}
                    initialValue={lastNameInitialValue}
                    autoCompleteType="family-name"
                    containerClassName={childClassName}
                    showError={false}
                />
            </div>
            <NameError className={shared.fieldErrorClassName} />
        </div>
    )
}