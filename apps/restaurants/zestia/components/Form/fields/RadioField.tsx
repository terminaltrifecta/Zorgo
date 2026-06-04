import { useMemo } from "react"
import RadioInput, {
    type RadioOption,
    type RadioOptionClassName,
} from "../primitives/RadioInput"
import useRegisterField from "../hooks/useRegisterField"
import useField from "../hooks/useField"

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

const defaultOptionClassName: RadioOptionClassName = (_opt, checked) =>
    `flex items-center gap-3 px-4 py-3 rounded-lg border cursor-pointer select-none transition-colors duration-150 ${
        checked
            ? "border-zestia-red-500 bg-red-50"
            : "border-stone-200 hover:border-stone-300"
    }`

const defaultLabelClassName: RadioOptionClassName = (_opt, checked) =>
    `text-sm font-semibold ${checked ? "text-zestia-red-500" : "text-stone-600"}`

export default function RadioField({
    name,
    choices,
    required = true,
    defaultValue = "",
    validate,
    className = "space-y-2",
    optionClassName = defaultOptionClassName,
    labelClassName = defaultLabelClassName,
}: {
    name: string
    choices: RadioChoice[]
    required?: boolean
    defaultValue?: string
    validate?: (value: string) => string | null
    className?: string
    optionClassName?: RadioOptionClassName
    labelClassName?: RadioOptionClassName
}) {
    const options = useMemo(() => normalizeChoices(choices), [choices])

    useRegisterField<string>({
        name,
        required,
        defaultValue,
        validate:
            validate ??
            (v => {
                if (required && !v) return "Please select an option."
                return null
            }),
    })

    const { value, setValue, error, clearError } = useField<string>(name)

    return (
        <RadioInput
            name={name}
            options={options}
            value={value ?? ""}
            onChange={v => {
                setValue(v)
                clearError()
            }}
            hasError={!!error}
            className={className}
            optionClassName={optionClassName}
            labelClassName={labelClassName}
        />
    )
}
