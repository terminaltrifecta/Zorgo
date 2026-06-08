// Form/composites/NameFields.tsx
import { z } from "zod"
import TextField from "../fields/TextField"
import { TextFieldSchema } from "../interfaces"


const NameFieldsSchema = TextFieldSchema.extend({
    fieldId: z.string().default("nameFields"),
    outerClassName: z.string().default("flex flex-col md:flex-row md:flex-around md:justify-between"),
    firstNamePlaceholder: z.string().default("First name"),
    lastNamePlaceholder: z.string().default("Last name"),
    firstNameInitialValue: z.string().default("Gio"),
    lastNameInitialValue: z.string().default("Mandwee"),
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
            />
            <TextField
                {...shared}
                fieldId="lastName"
                label="Last name"
                placeholder={lastNamePlaceholder}
                initialValue={lastNameInitialValue}
                autoCompleteType="family-name"
            />
        </div>
    )
}