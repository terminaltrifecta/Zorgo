import { useFormStore } from "../../../store/FormStore"
import type { FieldConfig } from "../../../store/FormStore"
import { useStore } from "zustand"

function getFieldError(config: FieldConfig, value: unknown): string | null {
    if (config.required && (value === undefined || value === null || value === "")) {
        return "Required."
    }
    return config.validate(value)
}

export default function useFormValidity() {
    const store = useFormStore()
    return useStore(store, (s) =>
        Object.entries(s.fieldConfigs).every(([name, config]) =>
            getFieldError(config, s.values[name]) === null
        )
    )
}
