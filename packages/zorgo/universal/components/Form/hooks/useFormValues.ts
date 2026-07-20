// Form/hooks/useFormValues.ts

import { useFormStore } from "../../../store/FormStore"
import { useStore } from "zustand"

export default function useFormValues() {
    const store = useFormStore()
    return useStore(store, s => s.values)
}