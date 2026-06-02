"use client"

import useForm, { FormStoreContext } from "@zorgo/universal/store/FormStore"
import { FormKeys } from "@zorgo"
import EmailField from "./_components/Email"
import PhoneField from "./_components/Phone"
import { useMemo } from "react"
import createForm from "@zorgo/universal/store/FormStore"

// all possible fields that a new form can choose from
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




// parent container children are placed in
export default function DynamicFormShell({ fields, onSubmit, children }) {
    const store = useMemo(() => createForm({ fields, onSubmit }), [])
    const handleSubmit = store.getState().handleSubmit

    return (
        <FormStoreContext.Provider value={store}>
            <form onSubmit={handleSubmit}>
                {children}
            </form>
        </FormStoreContext.Provider>
    )
}