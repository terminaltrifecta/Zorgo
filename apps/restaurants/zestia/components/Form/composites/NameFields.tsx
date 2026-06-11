// Form/composites/NameFields.tsx
import { z } from "zod"
import TextField from "../fields/TextField"
import { TextFieldSchema } from "../interfaces"


const NameFieldsSchema = TextFieldSchema.extend({
    fieldId: z.string().default("nameFields"),
    outerClassName: z.string().default("flex flex-col md:flex-row w-full gap-4"),
    firstNamePlaceholder: z.string().default("First name"),
    lastNamePlaceholder: z.string().default("Last name"),
    firstNameInitialValue: z.string().default(""),
    lastNameInitialValue: z.string().default(""),
    childClassName: z.string().default("flex flex-col w-full md:flex-1 md:min-w-0"),
})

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
        <div className={outerClassName}>
            <TextField
                {...shared}
                fieldId="firstName"
                label="First name"
                placeholder={firstNamePlaceholder}
                initialValue={firstNameInitialValue}
                autoCompleteType="given-name"
                containerClassName={childClassName}
            />
            <TextField
                {...shared}
                fieldId="lastName"
                label="Last name"
                placeholder={lastNamePlaceholder}
                initialValue={lastNameInitialValue}
                autoCompleteType="family-name"
                containerClassName={childClassName}
            />
        </div>
    )
}