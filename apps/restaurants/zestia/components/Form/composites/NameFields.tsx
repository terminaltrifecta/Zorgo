import FirstNameField from "../fields/FirstNameField"
import LastNameField from "../fields/LastNameField"
import { FieldError, FieldLabel, useRegisterField } from ".."
import ConditionalRenderer from "./ConditionalRenderer"

export default function NameFields({
    outerClassname,
    inputClassname,
    showError = true,
    showLabel = true,
    required
}: {
    outerClassname?: string,
    inputClassname?: string,
    showError?: boolean,
    showLabel?: boolean,
    required?: boolean
}) {

    return (
        <fieldset className={outerClassname}>
            <ConditionalRenderer when={v => showLabel}>
                <FieldLabel required={required}>First name</FieldLabel>
            </ConditionalRenderer>

            <ConditionalRenderer when={v => showError}>
                <FieldError name="firstName" />
            </ConditionalRenderer>

            <FirstNameField className={inputClassname} />

            <ConditionalRenderer when={v => showLabel}>
                <FieldLabel required={required}>Last name</FieldLabel>
            </ConditionalRenderer>

            <ConditionalRenderer when={v => showError}>
                <FieldError name="lastName" />
            </ConditionalRenderer>

            <FieldLabel required={required}>Last name</FieldLabel>

            <LastNameField className={inputClassname} />
        </fieldset>
    )
}