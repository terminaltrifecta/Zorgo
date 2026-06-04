// Form/hooks/useRegisterField.ts

import { useEffect } from "react"
import { useFormStore } from "@zorgo/universal/store/FormStore"

export default function useRegisterField<T>({
    name,
    required = false,
    validate,
    defaultValue,
}: {
    name: string
    required?: boolean
    validate?: (value: T) => string | null
    defaultValue?: T
}) {
    const store = useFormStore()

    useEffect(() => {
        return store.getState().registerField(name, {
            required,
            validate: validate
                ? (v) => validate(v as T)
                : () => null,
            defaultValue: defaultValue as unknown,
        })
    }, [])
}