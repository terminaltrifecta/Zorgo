// NameFields.tsx
import FirstNameField from "../fields/FirstNameField"
import LastNameField from "../fields/TextField"
import { CompositeProps } from "../interfaces"
import TextField from "../fields/TextField"



export default function NameFields({
    fieldClassName,
    outerClassName = "flex flex-col md:flex-row bg-red-500",
    firstNamePlaceholder = "First name",
    lastNamePlaceholder = "Last name",
    firstNameInitialValue = "",
    lastNameInitialValue = "",
    required = true,
    showLabel = true,
    showError = true,
    labelClassName = "flex-1",
    errorClassName = "flex-1",
    asteriskClassName = "text-red-500",
}: {
    fieldClassName: string
    outerClassName: string
    firstNamePlaceholder: string
    lastNamePlaceholder: string
    firstNameInitialValue: string
    lastNameInitialValue: string
    showLabel: boolean
    showError: boolean
    required: boolean
    labelClassName: string
    errorClassName: string
    asteriskClassName: string
}) {
    return (
        <div className={outerClassName}>
            <TextField
                fieldId="firstName"
                autoCompleteType="given-name"
                label="First name"
                initialValue={firstNameInitialValue}
                placeholder={firstNamePlaceholder}
                fieldAsteriskClassName={asteriskClassName}
                fieldClassName={fieldClassName}
                containerClassName={"flex flex-col"}
                disabled={false}
                showLabel={true}
                showError={true}
                required={required}
                fieldLabelClassName={labelClassName}
                fieldErrorClassName={errorClassName}
            />
            <TextField
                fieldId="lastName"
                autoCompleteType="family-name"
                label="Last name"
                initialValue={lastNameInitialValue}
                placeholder={lastNamePlaceholder}
                fieldAsteriskClassName={asteriskClassName}
                fieldClassName={fieldClassName}
                containerClassName={"flex flex-col"}
                disabled={false}
                showLabel={showLabel}
                showError={showError}
                required={required}
                fieldLabelClassName={labelClassName}
                fieldErrorClassName={errorClassName}
            />
        </div>
    )
}