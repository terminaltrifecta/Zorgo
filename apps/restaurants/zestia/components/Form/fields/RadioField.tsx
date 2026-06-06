import { useMemo } from "react"
import RadioInput, {
    type RadioOption,
} from "../primitives/RadioInput"
import useRegisterField from "../hooks/useRegisterField"
import useField from "../hooks/useField"
import { FieldProps } from "../interfaces"
import { validate } from "uuid"

export interface RadioChoice {
    label: string
    value?: string
}

function choiceValue(choice: RadioChoice) {
    return choice.value ?? choice.label.toLowerCase().replace(/\s+/g, "_")
}

function normalizeChoices(choices: RadioChoice[]): RadioOption[] {
    return choices.map(choice => ({
        label: choice.label,
        value: choiceValue(choice),
    }))
}

interface RadioFieldProps extends FieldProps<string> {
    options: RadioOption[]
}


export default function RadioField({
    name,
    required = true,
    fieldClassName: className = "space-y-2",
    options = [],
    label = "Radio field",
    fieldLabelClassName: labelClassName = "text-sm font-semibold",
    fieldErrorClassName: errorClassName = "text-red-500",
    containerClassName: outerClassName = "space-y-2",
}: RadioFieldProps) {

    useRegisterField<string>({
        name,
        required,
        defaultValue: "",
    })

    const { value, setValue, error, clearError } = useField<string>(name)

    return (
        <RadioInput
            options={options}
            value={value ?? ""}
            onChange={v => { setValue(v); clearError() }}
            hasError={!!error}
            className={className}
        />
    )
}
