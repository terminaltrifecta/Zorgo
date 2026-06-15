// Form/hooks/useField.ts

import { useFormStore } from "@zorgo/universal/store/FormStore"
import { useStore } from "zustand"

export default function useField<T>(name: string) {
    const store = useFormStore()
    const value = useStore(store, s => s.values[name]) as T
    const error = useStore(store, s => s.fieldErrors[name]) ?? null
    const setValue = (next: T) => store.getState().setValue(name, next)
    const clearError = () => store.getState().clearError(name)
    const validate = () => store.getState().validateField(name)
    const setError = (message: string) => store.getState().setFieldError(name, message)
    return { value, error, setValue, clearError, validate, setError }
}