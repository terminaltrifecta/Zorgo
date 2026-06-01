import { useEffect } from "react";
import { useDynamicForm } from "../Form";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { useMemo } from "react";

// Pick exactly one option; registers `selectedChoice` (or another string field) with the form shell.
export default function MutexCheckbox({
    choices,
    label,
    field = "selectedChoice",
    required = true,
}: {
    choices: { label: string; value?: string }[];
    label?: string;
    field?: "selectedChoice";
    required?: boolean;
}) {

    function mutexChoiceValue(choice: { label: string; value?: string }) {
        return choice.value ?? choice.label.toLowerCase().replace(/\s+/g, "_")
    }

    const { values, setValue, clearError, fieldErrors, registerField } = useDynamicForm()
    const normalizedChoices = useMemo(
        () => choices.map((choice) => ({ label: choice.label, value: mutexChoiceValue(choice) })),
        [choices],
    )
    const selected = values[field]

    useEffect(() => {
        return registerField({
            name: field,
            required: required && normalizedChoices.length > 0,
            validate: (value) => {
                if (!required || normalizedChoices.length === 0) return null
                const picked = String(value ?? "")
                if (!picked) return "Please select an option."
                if (!normalizedChoices.some((choice) => choice.value === picked)) {
                    return "Please select a valid option."
                }
                return null
            },
        })
    }, [registerField, field, required, normalizedChoices])

    return (
        <div className="flex-1 space-y-2">
            {label && <FieldLabel required={required && normalizedChoices.length > 0}>{label}</FieldLabel>}
            <FieldError name={field} />
            <div className="space-y-2">
                {normalizedChoices.map((choice) => {
                    const checked = selected === choice.value
                    return (
                        <label
                            key={choice.value}
                            className={`flex items-center gap-3 px-4 py-3 rounded-lg border cursor-pointer select-none transition-colors duration-150 ${checked
                                ? "border-zestia-red-500 bg-red-50"
                                : "border-stone-200 hover:border-stone-300"
                                }`}
                        >
                            <input
                                type="radio"
                                name={field}
                                value={choice.value}
                                checked={checked}
                                onChange={() => {
                                    setValue(field, choice.value)
                                    clearError(field)
                                }}
                                className="accent-zestia-red-500 w-4 h-4 shrink-0"
                            />
                            <span className={`text-sm font-semibold ${checked ? "text-zestia-red-500" : "text-stone-600"}`}>
                                {choice.label}
                            </span>
                        </label>
                    )
                })}
            </div>
        </div>
    )
}
