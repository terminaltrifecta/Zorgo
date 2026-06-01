import { DynamicFormFieldName, useDynamicForm } from "../Form"
import { fieldErrorClass } from "../constants"

export default function FieldError({ name }: { name: DynamicFormFieldName }) {
    const { fieldErrors } = useDynamicForm()
    const message = fieldErrors[name]
    if (!message) return null

    return (
        <p className={fieldErrorClass} role="alert">
            {message}
        </p>
    )
}


