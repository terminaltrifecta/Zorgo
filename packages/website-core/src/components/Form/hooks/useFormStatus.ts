// Form/hooks/useFormStatus.ts

import { useFormStore } from "@zorgo/universal/store/FormStore"
import { useStore } from "zustand"

export default function useFormStatus() {
    const store = useFormStore()
    const status = useStore(store, s => s.status)

    return {
        status,
        isIdle: status === "idle",
        isSubmitting: status === "sending",
        isSubmitted: status === "sent",
        isError: status === "error",
    }
}