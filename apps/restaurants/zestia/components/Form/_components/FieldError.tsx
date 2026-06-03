import { useFormStore } from "@zorgo/universal/store/FormStore"
import { fieldErrorClass } from "../constants"
import { FormKeys } from "@zorgo/universal/interfaces"
import { useStore } from "zustand"

export default function FieldError({ name }: { name: FormKeys }) {
    const store = useFormStore()
    const fieldErrors = useStore(store, s => s.fieldErrors)
    const message = fieldErrors[name]
    if (!message) return null

    return (
        <p className={fieldErrorClass} role="alert">
            {message}
        </p>
    )
}


