// Form/Form.tsx
"use client"
import { FormStoreContext } from "@zorgo/universal/store/FormStore"
import { useMemo } from "react"
import createForm from "@zorgo/universal/store/FormStore"

export default function DynamicFormShell({
    onSubmit,
    children,
}: {
    onSubmit: (values: Record<string, unknown>) => void | Promise<void>
    children: React.ReactNode
}) {
    const store = useMemo(() => createForm({ onSubmit }), [])
    return (
        <FormStoreContext.Provider value={store}>
            <form onSubmit={store.getState().handleSubmit}>
                {children}
            </form>
        </FormStoreContext.Provider>
    )
}