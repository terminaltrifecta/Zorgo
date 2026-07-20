// Form/components/ConditionalRenderer.tsx
// Unmount strategy — children unregister automatically via
// useRegisterField cleanup when condition is false.
import React, { useState, useEffect } from "react"
import useFormValues from "../hooks/useFormValues"
import { normalizeConditionValues } from "../utils"

export default function ConditionalRenderer({
    whenFormVal,
    whenFunction,
    whenMediaQuery,
    children,
}: {
    whenFormVal?: (values: Record<string, unknown>) => boolean
    whenFunction?: () => boolean
    whenMediaQuery?: string
    children: React.ReactNode
}) {
    const values = useFormValues()
    const [mediaMatches, setMediaMatches] = useState(() =>
        whenMediaQuery && typeof window !== "undefined"
            ? window.matchMedia(whenMediaQuery).matches
            : false
    )

    useEffect(() => {
        if (!whenMediaQuery) return
        const mq = window.matchMedia(whenMediaQuery)
        setMediaMatches(mq.matches)
        const handler = (e: MediaQueryListEvent) => setMediaMatches(e.matches)
        mq.addEventListener("change", handler)
        return () => mq.removeEventListener("change", handler)
    }, [whenMediaQuery])

    const met =
        (whenFormVal ? whenFormVal(normalizeConditionValues(values)) : false) ||
        (whenFunction ? whenFunction() : false) ||
        (whenMediaQuery ? mediaMatches : false)

    if (!met) return null
    return <>{children}</>
}