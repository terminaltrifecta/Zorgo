// universal/store/FormStore.ts
"use client"

import { createStore } from "zustand"
import { devtools } from "zustand/middleware"
import { immer } from "zustand/middleware/immer"
import { createContext, useContext } from "react"

// ─── Field config ──────────────────────────────────────────────────────────────
// Owned by each component. Lives in the store only for the duration
// the component is mounted.

// universal/store/FormStore.ts

export interface FieldConfig {
    required: boolean
    validate: (value: unknown) => string | null
    defaultValue?: unknown  // add this
}
// ─── Store shape ───────────────────────────────────────────────────────────────

interface FormState {
    values: Record<string, unknown>
    fieldConfigs: Record<string, FieldConfig>
    fieldErrors: Record<string, string>
    status: "idle" | "sending" | "sent" | "error"

    registerField: (name: string, config: FieldConfig) => () => void
    setValue: (name: string, value: unknown) => void
    validateAll: () => Record<string, string>
    handleSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>
    clearError: (name: string) => void
    setFieldError: (name: string, message: string) => void  // add
    validateField: (name: string) => string | null

}

// ─── Context ───────────────────────────────────────────────────────────────────

type FormStoreInstance = ReturnType<typeof createForm>

export const FormStoreContext = createContext<FormStoreInstance | null>(null)

export function useFormStore(): FormStoreInstance {
    const store = useContext(FormStoreContext)
    if (!store) throw new Error("Must be used inside DynamicFormShell")
    return store
}

// ─── Factory ───────────────────────────────────────────────────────────────────
// No `fields` param — the store starts empty.
// Components self-register on mount and unregister on unmount.

export default function createForm({
    onSubmit,
}: {
    onSubmit: (values: Record<string, unknown>) => void | Promise<void>
}) {
    return createStore<FormState>()(
        devtools(
            immer((set, get): FormState => ({
                values: {},
                fieldConfigs: {},
                fieldErrors: {},
                status: "idle",

                // Called in useEffect inside each field component.
                // Returns the cleanup fn — React calls it on unmount,
                // which drops the field from validation automatically.
                registerField: (name, config) => {
                    set(s => {
                        s.fieldConfigs[name] = config
                        if (!(name in s.values)) {
                            s.values[name] = config.defaultValue ?? ""  // was hardcoded ""
                        }
                    })
                    return () => {
                        set(s => {
                            delete s.fieldConfigs[name]
                            delete s.fieldErrors[name]
                            delete s.values[name]
                        })
                    }
                },

                setValue: (name, value) => {
                    set(s => { s.values[name] = value })
                },

                clearError: (name) => {
                    set(s => {
                        delete s.fieldErrors[name]
                        s.status = "idle"
                    })
                },

                // Pulls the validator from fieldConfigs — not a static registry.
                // Only registered (mounted) fields can be validated.
                validateField: (name) => {
                    const config = get().fieldConfigs[name]
                    if (!config) return null

                    const value = get().values[name]
                    const error = config.required && !value
                        ? "Required."
                        : config.validate(value)

                    set(s => {
                        if (error) {
                            s.fieldErrors[name] = error
                        } else {
                            delete s.fieldErrors[name]
                        }
                    })

                    return error ?? null
                },

                setFieldError: (name, message) => {
                    const config = get().fieldConfigs[name]
                    if (!config) return  // same guard as validateField — only registered fields

                    set(s => {
                        s.fieldErrors[name] = message
                    })
                },

                // Iterates only currently registered fields —
                // unmounted fields are automatically excluded.
                validateAll: () => {
                    const errors: Record<string, string> = {}
                    Object.keys(get().fieldConfigs).forEach(name => {
                        const error = get().validateField(name)
                        if (error) errors[name] = error
                    })
                    return errors
                },

                handleSubmit: async (e) => {
                    e.preventDefault()
                    const errors = get().validateAll()

                    if (Object.keys(errors).length > 0) {
                        set(s => { s.fieldErrors = errors; s.status = "error" })
                        return
                    }

                    set(s => { s.status = "sending" })
                    try {
                        await onSubmit(get().values)
                        set(s => { s.status = "sent" })
                    } catch {
                        set(s => { s.status = "error" })
                    }
                },
            }))
        )
    )
}