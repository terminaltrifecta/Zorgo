// Form/Form.tsx
"use client"
import { FormStoreContext } from "@zorgo/universal/store/FormStore"
import React, { useMemo, useRef } from "react"
import createForm from "@zorgo/universal/store/FormStore"

export default function DynamicFormShell({
    className,
    onSubmit,
    children,
}: {
    className?: string
    onSubmit: (values: Record<string, unknown>) => void | Promise<void>
    children: React.ReactNode
}) {
    const onSubmitRef = useRef(onSubmit)
    onSubmitRef.current = onSubmit
    const store = useMemo(() => createForm({ onSubmit: (...args) => onSubmitRef.current(...args) }), [])
    return (
        <FormStoreContext.Provider value={store}>
            <form onSubmit={store.getState().handleSubmit} className={className}>
                {children}
            </form>
        </FormStoreContext.Provider>
    )
}