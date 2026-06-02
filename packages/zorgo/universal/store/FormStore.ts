import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase";
import LogStore from "./LogStore";
import { FranchiseStatus, FranchiseStatusSchema } from "../schemas";
import { immer } from "zustand/middleware/immer";
import { createContext, useContext, useMemo } from "react";
import { DynamicFormValues, FormKeys } from "@shared/interfaces";
import { createStore } from "zustand";

// all possible form fields


function createEmptyForm(): DynamicFormValues {
    return {
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        eventType: "",
        eventDate: "",
        startTime: "",
        eventLocation: "",
        guestCount: 0,
        selectedItemIds: [],
        additionalHours: 0,
        notes: "",
        selectedChoice: "",
    }
}


/*
field registry is
FormKeys {
name:
required: boolean;
validate: (v: string) => {};
}
 
 
*/



// for a form singleton
interface FormState {
    values: DynamicFormValues; // all possible values will always initialize
    fieldErrors: Partial<Record<FormKeys, string>>;
    status: "idle" | "sending" | "sent" | "error";
    activeFields: FormKeys[]; // all the fields to validate against

    // set internal state to a new value
    setValue: (field: FormKeys, value: DynamicFormValues[FormKeys]) => void;
    validateAll: () => Partial<Record<FormKeys, string>>;
    clearError: (field: FormKeys) => void;
    validateField: (field: FormKeys) => string | null;
    registerField: (field: FormKeys) => () => void;

    handleSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
}


type FormStoreInstance = ReturnType<typeof createForm>
export const FormStoreContext = createContext<FormStoreInstance | null>(null)

export function useFormStore() {
    const store = useContext(FormStoreContext)
    if (!store) throw new Error("Must be used inside DynamicFormShell")
    return store
}

export default function createForm({
    fields,
    onSubmit,
}: {
    fields: FormKeys[]; // which fields to initialize
    onSubmit: (values: DynamicFormValues) => void | Promise<void>;
}) {
    return createStore<FormState>()(
        devtools(
            immer(

                (set, get): FormState => ({
                    values: createEmptyForm(),
                    activeFields: fields,

                    fieldErrors: {},
                    status: "idle",


                    // set a value for a field
                    setValue: (field: FormKeys, value: DynamicFormValues[FormKeys]) => {
                        set({ values: { ...get().values, [field]: value } })
                    },

                    clearError: (field: FormKeys) => {
                        set({ status: "idle" })
                        set({ fieldErrors: { ...get().fieldErrors, [field]: undefined } })
                    },

                    // get field validator and check against current val
                    validateField: (field: FormKeys) => {
                        const config = FIELD_REGISTRY[field]
                        const value = get().values[field]
                        const error = config.required && !value
                            ? "Required."
                            : config.validate(value)

                        set(s => { s.fieldErrors[field] = error ?? undefined })
                        return error
                    },

                    // run before submit
                    validateAll: () => {
                        const { activeFields } = get();
                        const errors: Partial<Record<FormKeys, string>> = {};
                        activeFields.forEach(field => {
                            const error = get().validateField(field);
                            if (error) {
                                errors[field] = error;
                            }
                        });
                        return errors;

                    },

                    registerField: (field: FormKeys) => {
                        return () => {
                            set({ activeFields: [...get().activeFields, field] })
                        }
                    },

                    handleSubmit: async (e: React.FormEvent<HTMLFormElement>) => {
                        e.preventDefault();
                        const errors = get().validateAll();
                        if (Object.keys(errors).length > 0) {
                            set({ fieldErrors: errors })
                            set({ status: "error" })
                            return;
                        }

                        set({ status: "sending" })
                        try {
                            await onSubmit(get().values);
                            set({ status: "sent" })
                        } catch {
                            set({ status: "error" })
                        }
                    }
                }))
        ),
    )
}

const FIELD_REGISTRY: Record<FormKeys, {
    required: boolean
    validate: (value: DynamicFormValues[FormKeys]) => string | null
}> = {
    phone: {
        required: true,
        validate: (v) => /^\d{10}$/.test((v as string).replace(/\D/g, "")) ? null : "Invalid phone number."
    },
    email: {
        required: false,
        validate: (v) => (v as string).includes("@") ? null : "Invalid email."
    },
    firstName: {
        required: true,
        validate: (v) => (v as string).length > 0 ? null : "First name required."
    },
    lastName: {
        required: true,
        validate: (v) => (v as string).length > 0 ? null : "Last name required."
    },
    eventType: {
        required: true,
        validate: (v) => (v as string).length > 0 ? null : "Event type required."
    },
    eventDate: {
        required: true,
        validate: (v) => (v as string).length > 0 ? null : "Event date required."
    },
    startTime: {
        required: true,
        validate: (v) => (v as string).length > 0 ? null : "Start time required."
    },
    eventLocation: {
        required: true,
        validate: (v) => (v as string).length > 0 ? null : "Event location required."
    },
    guestCount: {
        required: true,
        validate: (v) => (v as number) > 0 ? null : "Guest count required."
    },
    selectedItemIds: {
        required: true,
        validate: (v) => (v as number[]).length > 0 ? null : "Selected item IDs required."
    },
    additionalHours: {
        required: true,
        validate: (v) => (v as number) > 0 ? null : "Additional hours required."
    },
    notes: {
        required: false,
        validate: (v) => (v as string).length > 0 ? null : "Notes required."
    },
    selectedChoice: {
        required: false,
        validate: (v) => (v as string).length > 0 ? null : "Selected choice required."
    },
}