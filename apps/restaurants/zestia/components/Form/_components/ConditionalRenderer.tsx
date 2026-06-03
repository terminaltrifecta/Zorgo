import { useFormStore } from "@zorgo/universal/store/FormStore"
import { useStore } from "zustand"
import { DynamicFormValues } from "../Form"

// ConditionalRenderer.tsx
export default function ShowWhen({
    when,
    children,
}: {
    when: (values: DynamicFormValues) => boolean
    children: React.ReactNode
}) {
    const store = useFormStore()
    const visible = useStore(store, (s) => when(s.values))
    if (!visible) return null
    return children
}