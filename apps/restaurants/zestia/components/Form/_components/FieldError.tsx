import { useFormStore } from "@zorgo/universal/store/FormStore"
import { fieldErrorClass } from "../constants"
import { FormKeys } from "@zorgo/universal/interfaces"

export default function FieldError({ name }: { name: FormKeys }) {
    const store = useFormStore()
    const fieldErrors = store.getState().fieldErrors
    const message = fieldErrors[name]
    if (!message) return null

    return (
        <p className={fieldErrorClass} role="alert">
            {message}
        </p>
    )
}


