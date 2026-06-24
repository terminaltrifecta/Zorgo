// Form/hooks/useForm.ts

import { useFormStore } from "@zorgo/universal/store/FormStore"
import { useStore } from "zustand"
import { FormKeys } from "@zorgo"


export default function useForm({ fieldName }: { fieldName: FormKeys }) {

    const store = useFormStore()
    const currentValue = useStore(store, s => s.values[fieldName])
    const setValue = (value: unknown) => { useStore(store, s => s.setValue(fieldName, value)) } // should be typed to type of target field
    const clearError = () => { useStore(store, s => s.clearError(fieldName)) }
    const currentError = useStore(store, s => s.fieldErrors[fieldName])
    const validateField = () => { return useStore(store, s => s.validateField(fieldName)) }

    return {
        currentValue,
        setValue,
        clearError,
        currentError,
        validateField,
    }

}