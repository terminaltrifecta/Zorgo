// Form/components/ConditionalRenderer.tsx
// Unmount strategy — children unregister automatically via
// useRegisterField cleanup when condition is false.
import useFormValues from "../hooks/useFormValues"
import { normalizeConditionValues } from "../utils"

export default function ConditionalRenderer({
    when,
    children,
}: {
    when: (values: Record<string, unknown>) => boolean
    children: React.ReactNode
}) {
    const values = useFormValues()
    if (!when(normalizeConditionValues(values))) return null
    return <>{children}</>
}