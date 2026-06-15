// Form/hooks/useRegisterField.ts

import { useEffect, useRef } from "react"
import { useFormStore } from "@zorgo/universal/store/FormStore"

export default function useRegisterField<T>({
    name,
    required = false,
    validate,
    initialValue,
}: {
    name: string
    required?: boolean
    validate?: (value: T) => string | null
    initialValue?: T
}) {
    const store = useFormStore()
    const validateRef = useRef(validate)
    useEffect(() => { validateRef.current = validate }, [validate])

    useEffect(() => {
        return store.getState().registerField(name, {
            required,
            validate: (v) => validateRef.current?.(v as T) ?? null,
            defaultValue: initialValue,
        })
    }, [])
}