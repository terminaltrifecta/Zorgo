// NameFields.tsx
import TextField from "../fields/TextField"
import { FieldProps } from "../interfaces"
import { fieldDefaults } from "../interfaces"

export default function NameFields({
    outerClassName = "flex flex-col md:flex-row",
    firstNamePlaceholder = "First name",
    lastNamePlaceholder = "Last name",
    firstNameInitialValue = "",
    lastNameInitialValue = "",
    required = true,
    ...props
}: Partial<FieldProps<string>> & {
    outerClassName?: string
    firstNamePlaceholder?: string
    lastNamePlaceholder?: string
    firstNameInitialValue?: string
    lastNameInitialValue?: string
}) {
    return (
        <div className={outerClassName}>
            <TextField
                {...fieldDefaults}
                {...props}
                required={required}
                initialValue={firstNameInitialValue}
                placeholder={firstNamePlaceholder}
                fieldId="firstName"
                autoCompleteType="given-name"
                label="First name"
            />
            <TextField
                {...fieldDefaults}
                {...props}
                required={required}
                initialValue={lastNameInitialValue}
                placeholder={lastNamePlaceholder}
                fieldId="lastName"
                autoCompleteType="family-name"
                label="Last name"
            />
        </div>
    )
}