"use client"

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react"
import GoogleMapsScript from "@/app/food-truck/components/GoogleMapsScript"
import { getTodayDateString, getCurrentTimeString } from "./utils"



// all possible form fields
export interface DynamicFormValues {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    eventType: string;
    eventDate: string;
    startTime: string;
    eventLocation: string;
    guestCount: number;
    selectedItemIds: number[];
    additionalHours: number;
    notes: string;
    selectedChoice: string;
}

// submitted values will be a subset of all possible values
export type DynamicFormSubmitValues = Partial<DynamicFormValues>

// default initialized values
export const defaultDynamicFormValues: DynamicFormValues = {
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    eventType: "",
    eventDate: getTodayDateString(),
    startTime: getCurrentTimeString(),
    eventLocation: "",
    guestCount: 50,
    selectedItemIds: [],
    additionalHours: 0,
    notes: "",
    selectedChoice: "",
}

// names of each field
export type DynamicFormFieldName = keyof DynamicFormValues

// how the field should behave
export type DynamicFormFieldConfig<K extends DynamicFormFieldName = DynamicFormFieldName> = {
    name: K;
    required?: boolean;
    validate?: (value: DynamicFormValues[K], values: DynamicFormValues) => string | null;
}

// parent container api for children to interact with
export type DynamicFormContextValue = {
    values: DynamicFormValues;
    fieldErrors: Partial<Record<DynamicFormFieldName, string>>;
    status: "idle" | "sending" | "sent" | "error";
    submitLabel: string;
    setValue: <K extends DynamicFormFieldName>(field: K, value: DynamicFormValues[K]) => void;
    clearError: (field: DynamicFormFieldName) => void;
    validateField: (
        field: DynamicFormFieldName,
        valuesOverride?: Partial<DynamicFormValues>,
    ) => string | null;
    registerField: (field: DynamicFormFieldConfig) => () => void;
}

export const DynamicFormContext = createContext<DynamicFormContextValue | null>(null)

// hook to access the form api
export function useDynamicForm() {
    const context = useContext(DynamicFormContext)
    if (!context) {
        throw new Error("Dynamic form fields must be rendered inside Form.")
    }
    return context
}

// parent container children are placed in
export default function DynamicFormShell({
    children,
    onSubmit,
    submitLabel = "Submit",
    initialValues,
}: {
    children: React.ReactNode;
    onSubmit: (values: DynamicFormSubmitValues) => void | Promise<void>;
    submitLabel?: string;
    initialValues?: Partial<DynamicFormValues>;
}) {
    const [values, setValues] = useState<DynamicFormValues>({
        ...defaultDynamicFormValues,
        ...initialValues,
    })
    const [fieldErrors, setFieldErrors] = useState<Partial<Record<DynamicFormFieldName, string>>>({})
    const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle")
    const fieldRegistry = useRef(new Map<DynamicFormFieldName, DynamicFormFieldConfig>())


    // internal helper for clearing a field error
    const clearError = useCallback((field: DynamicFormFieldName) => {
        setFieldErrors((prev) => {
            const next = { ...prev }
            delete next[field]
            return next
        })
    }, [])


    // bring component value to the shell
    const setValue = useCallback(<K extends DynamicFormFieldName>(field: K, value: DynamicFormValues[K]) => {
        setValues((prev) => ({ ...prev, [field]: value }))
    }, [])

    // tell the shell that a field is being used; ensure it gets validated and whatnot
    const registerField = useCallback((field: DynamicFormFieldConfig) => {
        fieldRegistry.current.set(field.name, field)

        return () => {
            fieldRegistry.current.delete(field.name)
            clearError(field.name)
        }
    }, [clearError])

    function normalizeFieldValue(value: DynamicFormValues[DynamicFormFieldName]) {
        return typeof value === "string" ? value.trim() : value
    }

    function runFieldValidation(
        field: DynamicFormFieldConfig,
        formValues: DynamicFormValues,
    ): string | null {
        const value = normalizeFieldValue(formValues[field.name])
        const stringValue = typeof value === "string" ? value.trim() : String(value ?? "")

        if (field.required && !stringValue) return "Required."

        return field.validate?.(value as never, formValues) ?? null
    }

    const validateField = useCallback((
        fieldName: DynamicFormFieldName,
        valuesOverride?: Partial<DynamicFormValues>,
    ): string | null => {
        const field = fieldRegistry.current.get(fieldName)
        if (!field) return null

        const formValues = { ...values, ...valuesOverride }
        const error = runFieldValidation(field, formValues)

        setFieldErrors((prev) => {
            if (!error) {
                if (!prev[fieldName]) return prev
                const next = { ...prev }
                delete next[fieldName]
                return next
            }
            if (prev[fieldName] === error) return prev
            return { ...prev, [fieldName]: error }
        })

        return error
    }, [values])

    const contextValue = useMemo<DynamicFormContextValue>(() => ({
        values,
        fieldErrors,
        status,
        submitLabel,
        setValue,
        clearError,
        validateField,
        registerField,
    }), [values, fieldErrors, status, submitLabel, setValue, clearError, validateField, registerField])

    const buildValues = useCallback((): DynamicFormSubmitValues => {
        const submittedValues: DynamicFormSubmitValues = {}

        fieldRegistry.current.forEach((_field, fieldName) => {
            submittedValues[fieldName] = normalizeFieldValue(values[fieldName]) as never
        })

        return submittedValues
    }, [values])


    const validate = useCallback((): boolean => {
        const errors: Partial<Record<DynamicFormFieldName, string>> = {}

        fieldRegistry.current.forEach((field, fieldName) => {
            const error = runFieldValidation(field, values)
            if (error) errors[fieldName] = error
        })

        setFieldErrors(errors)
        return Object.keys(errors).length === 0
    }, [values])

    // tell implmentor that form is being submitted
    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()
        if (!validate()) return

        setStatus("sending")
        try {
            await onSubmit(buildValues())
            setStatus("sent")
        } catch {
            setStatus("error")
        }
    }

    return (
        <form onSubmit={handleSubmit} className="bg-primary border bg-white border-stone-200 rounded-xl p-6 flex flex-col gap-6">
            <DynamicFormContext.Provider value={contextValue}>
                {children}
            </DynamicFormContext.Provider>
        </form>
    )

}


